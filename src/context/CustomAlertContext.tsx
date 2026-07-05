import React, { createContext, useContext, useState, ReactNode } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInDown, ZoomIn } from 'react-native-reanimated';
import { useTheme } from '@/hooks/useTheme';

export interface AlertButton {
  text?: string;
  onPress?: () => void | Promise<void>;
  style?: 'default' | 'cancel' | 'destructive';
}

interface AlertOptions {
  title: string;
  message?: string;
  buttons?: AlertButton[];
}

interface CustomAlertContextType {
  showAlert: (title: string, message?: string, buttons?: AlertButton[]) => void;
}

const CustomAlertContext = createContext<CustomAlertContextType | undefined>(undefined);

export const useCustomAlert = () => {
  const context = useContext(CustomAlertContext);
  if (!context) {
    throw new Error('useCustomAlert must be used within a CustomAlertProvider');
  }
  return context;
};

export const CustomAlertProvider = ({ children }: { children: ReactNode }) => {
  const [alertConfig, setAlertConfig] = useState<AlertOptions | null>(null);
  const { colors, typography, radii, spacing } = useTheme();

  const showAlert = (title: string, message?: string, buttons?: AlertButton[]) => {
    // If no buttons provided, default to a single OK button
    const defaultButtons: AlertButton[] = [{ text: 'OK', onPress: () => closeAlert() }];
    
    setAlertConfig({
      title,
      message,
      buttons: buttons || defaultButtons,
    });
  };

  const closeAlert = () => {
    setAlertConfig(null);
  };

  return (
    <CustomAlertContext.Provider value={{ showAlert }}>
      {children}
      
      <Modal
        visible={alertConfig !== null}
        transparent
        animationType="none"
        onRequestClose={closeAlert}
      >
        {alertConfig && (
          <View style={styles.overlay}>
            {/* Background Dim */}
            <Animated.View 
              entering={FadeIn.duration(200)} 
              exiting={FadeOut.duration(200)}
              style={StyleSheet.absoluteFill}
            >
              <TouchableOpacity 
                activeOpacity={1} 
                style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.6)' }]} 
                onPress={closeAlert} 
              />
            </Animated.View>

            {/* Alert Box */}
            <Animated.View 
              entering={ZoomIn.springify().damping(18).stiffness(200)}
              style={[
                styles.alertBox,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderRadius: radii.xl,
                  borderColor: colors.border,
                  borderWidth: 1,
                }
              ]}
            >
              <View style={{ padding: spacing.lg }}>
                <Text style={[typography.h2, { color: colors.text, textAlign: 'center', marginBottom: alertConfig.message ? spacing.xs : 0 }]}>
                  {alertConfig.title}
                </Text>
                
                {alertConfig.message && (
                  <Text style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}>
                    {alertConfig.message}
                  </Text>
                )}
              </View>

              <View style={[styles.buttonContainer, { borderTopColor: colors.border }]}>
                {alertConfig.buttons?.map((btn, index) => {
                  const isCancel = btn.style === 'cancel';
                  const isDestructive = btn.style === 'destructive';
                  const isLast = index === alertConfig.buttons!.length - 1;

                  return (
                    <TouchableOpacity
                      key={index}
                      style={[
                        styles.button,
                        { borderRightColor: colors.border },
                        !isLast && { borderRightWidth: alertConfig.buttons!.length > 2 ? 0 : StyleSheet.hairlineWidth },
                        alertConfig.buttons!.length > 2 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, width: '100%' }
                      ]}
                      onPress={async () => {
                        closeAlert();
                        if (btn.onPress) {
                          // Allow modal closing animation to start before heavy task
                          setTimeout(() => {
                            btn.onPress!();
                          }, 50);
                        }
                      }}
                    >
                      <Text 
                        style={[
                          typography.body, 
                          { 
                            color: isDestructive ? colors.error : isCancel ? colors.textSecondary : colors.primary,
                            fontWeight: isCancel ? '400' : '600'
                          }
                        ]}
                      >
                        {btn.text || 'OK'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </Animated.View>
          </View>
        )}
      </Modal>
    </CustomAlertContext.Provider>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  alertBox: {
    width: '100%',
    maxWidth: 340,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 15,
  },
  buttonContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  button: {
    flex: 1,
    minWidth: '50%',
    paddingVertical: 16,
    justifyContent: 'center',
    alignItems: 'center',
  }
});
