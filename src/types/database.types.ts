export type Profile = {
  id: string;
  full_name: string;
  email: string;
  role: 'ADMIN' | 'STUDENT';
  bio: string | null;
  skill_category_id: string | null;
  contact_number: string | null;
  avatar_url: string | null;
  resume_url: string | null;
  availability_status: string | null;
  rating_avg: number;
  rating_count: number;
  projects_completed: number;
  university_verified: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  location_lat: number | null;
  location_lng: number | null;
  share_location: boolean;
};

export type SkillCategory = {
  id: string;
  name: string;
  icon: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type ProfileSkill = {
  id: string;
  profile_id: string;
  skill_name: string;
  endorsement_count: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

// Joined type for the Discovery Feed
export type DiscoveryProfile = Profile & {
  skill_categories: Pick<SkillCategory, 'name'> | null;
  profile_skills: Pick<ProfileSkill, 'skill_name' | 'endorsement_count'>[];
};

export type RatingReview = {
  id: string;
  reviewer_id: string;
  reviewee_id: string;
  post_id: string | null;
  rating: number;
  feedback: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type Report = {
  id: string;
  reporter_id: string;
  reported_post_id: string | null;
  reported_profile_id: string | null;
  reason: string;
  status: 'PENDING' | 'RESOLVED' | 'DISMISSED';
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type SkillDetailProfile = Profile & {
  skill_categories: Pick<SkillCategory, 'name'> | null;
  profile_skills: Pick<ProfileSkill, 'skill_name' | 'endorsement_count'>[];
  ratings_reviews: (RatingReview & {
    profiles: Pick<Profile, 'full_name' | 'avatar_url'> | null; // Aliased in Supabase as 'profiles' because it joins to auth.users / profiles
  })[];
};

export type CollaborationPost = {
  id: string;
  author_id: string;
  title: string;
  description: string;
  category_id: string;
  required_skills: string[]; // JSONB in db, parsed as string array
  team_size: number;
  deadline: string; // ISO date string
  status: 'OPEN' | 'IN_PROGRESS' | 'CLOSED';
  location_lat: number | null;
  location_lng: number | null;
  location_name: string | null; // Used as the simple text tag per plan
  is_boosted: boolean;
  boosted_until: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type FeedPost = CollaborationPost & {
  profiles: Pick<Profile, 'full_name' | 'avatar_url'> | null;
  skill_categories: Pick<SkillCategory, 'name'> | null;
  post_applications: [{ count: number }] | null;
};

export type PostApplication = {
  id: string;
  post_id: string;
  applicant_id: string;
  message: string | null;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type PostDetailData = CollaborationPost & {
  profiles: Pick<Profile, 'full_name' | 'avatar_url'> | null;
  skill_categories: Pick<SkillCategory, 'name'> | null;
  post_applications: (PostApplication & {
    profiles: Pick<Profile, 'full_name' | 'avatar_url' | 'bio' | 'rating_avg'> | null;
  })[];
};

export type Conversation = {
  id: string;
  participant_one_id: string;
  participant_two_id: string;
  last_message_at: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  is_read: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type Notification = {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string;
  related_id: string | null;
  is_read: boolean;
  created_at: string;
  created_by: string | null;
  updated_at: string;
  updated_by: string | null;
  deleted_at: string | null;
  deleted_by: string | null;
};
