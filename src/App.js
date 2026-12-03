import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ImageBackground,
  SafeAreaView,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useFonts } from 'expo-font';
import { Audiowide_400Regular } from '@expo-google-fonts/audiowide/400Regular';
import { LeagueSpartan_900Black } from '@expo-google-fonts/league-spartan/900Black';
import { Montserrat_500Medium } from '@expo-google-fonts/montserrat/500Medium';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import Brand from './components/Brand';
import DashboardScreen from './components/DashboardScreen';
import FeatureStrip from './components/FeatureStrip';
import LoginPanel from './components/LoginPanel';
import ProfileScreen from './components/ProfileScreen';
import RoleScreen from './components/RoleScreen';
import NewCustomerScreen from './components/NewCustomerScreen';
import MasterEquipmentList from './components/MasterEquipmentList';
import MasterEquipmentForm from './components/MasterEquipmentForm';
import MasterEquipmentDetails from './components/MasterEquipmentDetails';
import CustomerMasterList from './components/CustomerMasterList';
import CustomerMasterDetails from './components/CustomerMasterDetails';
import ThemePopup from './components/ThemePopup';
import LogoLoader from './components/LogoLoader';
import { clearSession, loadSession, saveSession } from './services/sessionStorage';
import styles from './styles';
import dashboardStyles from './styles/dashboardStyles';

const labImage = require('../assets/laboratory-scene.jpg');

export default function App() {
  const { width } = useWindowDimensions();
  const compact = width < 1024;
  const narrow = width < 420;
  const [fontsLoaded, fontError] = useFonts({
    Audiowide: Audiowide_400Regular,
    LeagueSpartan: LeagueSpartan_900Black,
    Montserrat: Montserrat_500Medium,
  });
  const [session, setSession] = useState(null);
  const [isRestoringSession, setIsRestoringSession] = useState(true);
  const [screen, setScreen] = useState('login');
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isLoginLoading, setIsLoginLoading] = useState(false);
  const [popupMessage, setPopupMessage] = useState('');
  const [equipmentId, setEquipmentId] = useState(null);
  const [equipmentMode, setEquipmentMode] = useState('add');
  const [customerId, setCustomerId] = useState(null);
  const [customerMode, setCustomerMode] = useState('add');

  useEffect(() => {
    let isMounted = true;

    loadSession()
      .then((savedSession) => {
        if (!isMounted) return;
        setSession(savedSession);
        if (savedSession) setScreen('dashboard');
      })
      .catch((error) => {
        if (isMounted) setPopupMessage(error.message);
      })
      .finally(() => {
        if (isMounted) setIsRestoringSession(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  if (fontError) throw fontError;
  if (!fontsLoaded) return null;

  const onLoginSuccess = (nextSession) => {
    setSession(nextSession);
    setScreen('dashboard');
  };

  const onLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await clearSession();
      setSession(null);
      setScreen('login');
      setPopupMessage('You have been logged out.');
    } catch (error) {
      setPopupMessage(error instanceof Error ? error.message : 'Unable to clear the login session.');
    } finally {
      setIsLoggingOut(false);
    }
  };

  const onSessionUpdate = (updatedSession) => {
    setSession(updatedSession);
    saveSession(updatedSession).catch(() => {});
  };

  const screenTitles = {
    technical: 'Technical Manager',
    engineer: 'Calibration Engineer',
    admin: 'Administration Executive',
  };

  let currentScreen;
  if (isRestoringSession) {
    currentScreen = (
      <View style={dashboardStyles.profileState}>
        <ActivityIndicator size="large" color="#0785A5" />
        <Text style={dashboardStyles.profileStateText}>Restoring session…</Text>
      </View>
    );
  } else if (screen === 'login' || !session) {
    currentScreen = (
      <LoginPanel
        compact={narrow}
        onLoginSuccess={onLoginSuccess}
        onLoadingChange={setIsLoginLoading}
      />
    );
  } else if (screen === 'dashboard') {
    currentScreen = (
      <DashboardScreen
        user={session.user}
        onNavigate={setScreen}
        onLogout={onLogout}
        isLoggingOut={isLoggingOut}
      />
    );
  } else if (screen === 'profile') {
    currentScreen = (
      <ProfileScreen
        session={session}
        isLoading={isRestoringSession}
        onBack={() => setScreen('dashboard')}
      />
    );
  } else if (screen === 'new-customer') {
    const role = session?.user?.user_type;
    if (role !== 'admin' && role !== 'technical_manager') {
      currentScreen = (
        <DashboardScreen
          user={session.user}
          onNavigate={setScreen}
          onLogout={onLogout}
          isLoggingOut={isLoggingOut}
        />
      );
    } else {
      currentScreen = (
        <NewCustomerScreen
          session={session}
          onSessionUpdate={onSessionUpdate}
          onBack={() => setScreen('dashboard')}
          onUnauthorized={() => {
            setSession(null);
            setScreen('login');
          }}
        />
      );
    }
  } else if (screen === 'customer-list') {
    currentScreen = (
      <CustomerMasterList
        session={session}
        onSessionUpdate={onSessionUpdate}
        onBack={() => setScreen('dashboard')}
        onAdd={() => {
          setCustomerMode('add');
          setCustomerId(null);
          setScreen('customer-form');
        }}
        onView={(id) => {
          setCustomerId(id);
          setScreen('customer-details');
        }}
        onUnauthorized={() => {
          setSession(null);
          setScreen('login');
        }}
      />
    );
  } else if (screen === 'customer-form') {
    if (session?.user?.user_type === 'calibration_engineer') {
      setScreen('customer-list');
    } else {
      currentScreen = (
        <NewCustomerScreen
          session={session}
          customerId={customerMode === 'edit' ? customerId : null}
          onSessionUpdate={onSessionUpdate}
          onBack={() => setScreen(customerMode === 'edit' ? 'customer-details' : 'customer-list')}
          onUnauthorized={() => {
            setSession(null);
            setScreen('login');
          }}
        />
      );
    }
  } else if (screen === 'customer-details') {
    currentScreen = (
      <CustomerMasterDetails
        session={session}
        customerId={customerId}
        onSessionUpdate={onSessionUpdate}
        onBack={() => setScreen('customer-list')}
        onEdit={() => {
          setCustomerMode('edit');
          setScreen('customer-form');
        }}
        onUnauthorized={() => {
          setSession(null);
          setScreen('login');
        }}
      />
    );
  } else if (screen === 'equipment-list') {
    currentScreen = (
      <MasterEquipmentList
        session={session}
        onSessionUpdate={onSessionUpdate}
        onBack={() => setScreen('dashboard')}
        onAdd={() => {
          setEquipmentMode('add');
          setEquipmentId(null);
          setScreen('equipment-form');
        }}
        onView={(id) => {
          setEquipmentId(id);
          setScreen('equipment-details');
        }}
        onUnauthorized={() => {
          setSession(null);
          setScreen('login');
        }}
      />
    );
  } else if (screen === 'equipment-form') {
    if (session?.user?.user_type === 'calibration_engineer') {
      currentScreen = (
        <MasterEquipmentList
          session={session}
          onSessionUpdate={onSessionUpdate}
          onBack={() => setScreen('dashboard')}
          onAdd={() => setScreen('equipment-list')}
          onView={(id) => {
            setEquipmentId(id);
            setScreen('equipment-details');
          }}
          onUnauthorized={() => {
            setSession(null);
            setScreen('login');
          }}
        />
      );
    } else {
      currentScreen = (
        <MasterEquipmentForm
          session={session}
          equipmentId={equipmentMode === 'edit' ? equipmentId : null}
          onSessionUpdate={onSessionUpdate}
          onBack={() => setScreen(equipmentMode === 'edit' ? 'equipment-details' : 'equipment-list')}
          onUnauthorized={() => {
            setSession(null);
            setScreen('login');
          }}
        />
      );
    }
  } else if (screen === 'equipment-details') {
    currentScreen = (
      <MasterEquipmentDetails
        session={session}
        equipmentId={equipmentId}
        onSessionUpdate={onSessionUpdate}
        onBack={() => setScreen('equipment-list')}
        onEdit={() => {
          setEquipmentMode('edit');
          setScreen('equipment-form');
        }}
        onUnauthorized={() => {
          setSession(null);
          setScreen('login');
        }}
      />
    );
  } else {
    currentScreen = (
      <RoleScreen
        title={screenTitles[screen] || 'Dashboard'}
        onBack={() => setScreen('dashboard')}
      />
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.pageFrame, compact && styles.pageFrameCompact]}>
          <View style={[styles.header, compact && styles.headerCompact]}>
            <Brand compact={compact} narrow={narrow} />
          </View>

          {screen === 'login' && !session && !isRestoringSession ? (
            <View style={[styles.mainContent, compact && styles.mainContentCompact]}>
              <View style={[styles.visualPanel, compact && styles.visualPanelCompact]}>
                <ImageBackground
                  source={labImage}
                  resizeMode="cover"
                  style={[styles.labImage, compact && styles.labImageCompact]}
                >
                  <LinearGradient
                    colors={['rgba(0,70,100,0.02)', 'rgba(0,70,100,0.13)']}
                    style={styles.imageTint}
                  />
                  {compact && (
                    <View style={styles.mobileImageLabel}>
                      <Text style={styles.mobileImageLabelTitle}>Precision. Trust. Traceability.</Text>
                      <Text style={styles.mobileImageLabelSub}>VIMTECH Calibration LLP</Text>
                    </View>
                  )}
                </ImageBackground>
              </View>
              <View style={[styles.formPanelWrap, compact && styles.formPanelWrapCompact]}>
                {currentScreen}
              </View>
            </View>
          ) : (
            <View style={[styles.mainContent, compact && styles.mainContentCompact]}>
              {currentScreen}
            </View>
          )}

          {screen === 'login' && !session && !isRestoringSession ? <FeatureStrip compact={compact} /> : null}
        </View>
      </ScrollView>
      <ThemePopup
        visible={Boolean(popupMessage)}
        message={popupMessage}
        onDismiss={() => setPopupMessage('')}
      />
      <LogoLoader visible={isRestoringSession || isLoginLoading || isLoggingOut} />
    </SafeAreaView>
  );
}
