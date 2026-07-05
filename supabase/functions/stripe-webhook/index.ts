import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0"
import Stripe from "https://esm.sh/stripe@16.10.0?target=deno&no-check"

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') as string, {
  apiVersion: '2024-06-20',
  httpClient: Stripe.createFetchHttpClient(),
});

const cryptoProvider = Stripe.createCryptoProvider();

serve(async (request) => {
  const signature = request.headers.get('Stripe-Signature');
  const webhookSecret = Deno.env.get('STRIPE_WEBHOOK_SECRET');
  
  if (!signature || !webhookSecret) {
    return new Response('Webhook Secret or Signature missing', { status: 400 });
  }

  try {
    const body = await request.text();
    const event = await stripe.webhooks.constructEventAsync(
      body,
      signature,
      webhookSecret,
      undefined,
      cryptoProvider
    );

    if (event.type === 'payment_intent.succeeded') {
      const paymentIntent = event.data.object;
      const { post_id, tier, purchaser_id } = paymentIntent.metadata;

      if (!post_id || !tier || !purchaser_id) {
        throw new Error('Missing metadata in payment intent');
      }

      // Use service role key to bypass RLS
      const supabaseAdmin = createClient(
        Deno.env.get('SUPABASE_URL') ?? '',
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
      );

      // Determine boost end date
      const days = tier === 'BASIC_3DAY' ? 3 : 7;
      const boostEnd = new Date();
      boostEnd.setDate(boostEnd.getDate() + days);

      // 1. Insert into post_boosts
      const { error: boostError } = await supabaseAdmin
        .from('post_boosts')
        .insert({
          post_id,
          purchaser_id,
          tier,
          stripe_payment_intent_id: paymentIntent.id,
          amount: paymentIntent.amount / 100,
          currency: paymentIntent.currency,
          status: 'succeeded',
          boost_start: new Date().toISOString(),
          boost_end: boostEnd.toISOString()
        });
        
      if (boostError) throw boostError;

      // 2. Update collaboration_posts
      const { error: updateError } = await supabaseAdmin
        .from('collaboration_posts')
        .update({
          is_boosted: true,
          boosted_until: boostEnd.toISOString()
        })
        .eq('id', post_id);

      if (updateError) throw updateError;
    }

    return new Response(JSON.stringify({ received: true }), { status: 200 });
  } catch (err: any) {
    console.error(`Webhook Error: ${err.message}`);
    return new Response(`Webhook Error: ${err.message}`, { status: 400 });
  }
});
