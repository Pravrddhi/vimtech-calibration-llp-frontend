import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ImageBackground,
  Platform,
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
import UserManagement from './pages/UserManagement';
import SetNewPasswordScreen from './components/SetNewPasswordScreen';
import NewCustomerScreen from './components/NewCustomerScreen';
import MasterEquipmentList from './components/MasterEquipmentList';
import MasterEquipmentForm from './components/MasterEquipmentForm';
import MasterEquipmentDetails from './components/MasterEquipmentDetails';
import CustomerMasterList from './components/CustomerMasterList';
import CustomerMasterDetails from './components/CustomerMasterDetails';
import WorkOrderList from './modules/work-orders/pages/WorkOrderList';
import WorkOrderForm from './modules/work-orders/pages/WorkOrderForm';
import WorkOrderDetails from './modules/work-orders/pages/WorkOrderDetails';
import ThemePopup from './components/ThemePopup';
import LogoLoader from './components/LogoLoader';
import PermissionProvider from './permissions/PermissionProvider';
import PermissionRoute from './permissions/PermissionRoute';
import AccessDeniedScreen from './permissions/AccessDeniedScreen';
import usePermissions from './permissions/usePermissions';
import { clearSession, loadSession, saveSession } from './services/sessionStorage';
import styles from './styles';
import dashboardStyles from './styles/dashboardStyles';

const labImage = require('../assets/laboratory-scene.jpg');

function isMustChangePassword(sess) {
  return Boolean(
    sess?.must_change_password === true ||
    sess?.user?.must_change_password === true,
  );
}

function setWebPath(path) {
  if (
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    window.history &&
    typeof window.history.replaceState === 'function' &&
    window.location.pathname !== path
  ) {
    window.history.replaceState({}, '', path);
  }
}

function AppContent({
  session,
  setSession,
  onSessionUpdate,
  onUnauthorized,
  onPasswordChangeRequired,
}) {
  const { width } = useWindowDimensions();
  const compact = width < 1024;
  const narrow = width < 420;
  const [fontsLoaded, fontError] = useFonts({
    Audiowide: Audiowide_400Regular,
    LeagueSpartan: LeagueSpartan_900Black,
    Montserrat: Montserrat_500Medium,
  });

  const {
    user: permissionUser,
    permissions,
    isPermissionsLoading,
    permissionsLoaded,
    permissionsError,
    permissionsErrorStatus,
    loadPermissions,
    refreshPermissions,
    clearPermissions,
  } = usePermissions();

  const [isRestoringSession, setIsRestoringSession] = useState(true);
  const [screen, setScreen] = useState('login');
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isLoginLoading, setIsLoginLoading] = useState(false);
  const [popupMessage, setPopupMessage] = useState('');
  const [equipmentId, setEquipmentId] = useState(null);
  const [equipmentMode, setEquipmentMode] = useState('add');
  const [customerId, setCustomerId] = useState(null);
  const [customerMode, setCustomerMode] = useState('add');
  const [workOrderId, setWorkOrderId] = useState(null);
  const [workOrderMode, setWorkOrderMode] = useState('add');
  const [workOrderNotice, setWorkOrderNotice] = useState('');
  const [workOrderListNotice, setWorkOrderListNotice] = useState('');

  useEffect(() => {
    let isMounted = true;

    loadSession()
      .then(async (savedSession) => {
        if (!isMounted) return;
        if (!savedSession) {
          clearPermissions();
          setSession(null);
          setScreen('login');
          setWebPath('/');
          return;
        }
        setSession(savedSession);
        if (isMustChangePassword(savedSession)) {
          clearPermissions();
          setScreen('change-password');
          setWebPath('/change-password');
          return;
        }
        const ok = await loadPermissions(savedSession);
        if (!isMounted) return;
        if (ok) {
          setScreen('dashboard');
          if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location.pathname === '/change-password') {
            setWebPath('/');
          }
        }
      })
      .catch((error) => {
        if (!isMounted) return;
        clearPermissions();
        setSession(null);
        setScreen('login');
        setPopupMessage(error.message);
      })
      .finally(() => {
        if (isMounted) setIsRestoringSession(false);
      });

    return () => {
      isMounted = false;
    };
  }, [clearPermissions, loadPermissions, setSession]);

  const mustChangePassword = isMustChangePassword(session);
  const isInactiveUserError = permissionsErrorStatus === 403 && Boolean(permissionsError);

  useEffect(() => {
    if (!isRestoringSession && session && mustChangePassword && screen !== 'change-password') {
      setScreen('change-password');
      setWebPath('/change-password');
    } else if (!isRestoringSession && !session && !isInactiveUserError && screen !== 'login') {
      setScreen('login');
      setWebPath('/');
    }
  }, [isInactiveUserError, isRestoringSession, mustChangePassword, screen, session]);

  if (fontError) throw fontError;
  if (!fontsLoaded) return null;

  const activeSession = session
    ? {
        ...session,
        user: permissionUser || session.user,
      }
    : null;

  const onLoginSuccess = async (nextSession) => {
    setSession(nextSession);
    if (isMustChangePassword(nextSession)) {
      clearPermissions();
      setScreen('change-password');
      setWebPath('/change-password');
      return;
    }

    setIsLoginLoading(true);
    try {
      const ok = await loadPermissions(nextSession);
      if (ok) {
        setScreen('dashboard');
        setWebPath('/');
      }
    } finally {
      setIsLoginLoading(false);
    }
  };

  const handlePasswordChanged = async (result) => {
    const freshSession = {
      user: {
        ...(session?.user || {}),
        must_change_password: false,
      },
      access: result.access,
      refresh: result.refresh,
      must_change_password: false,
    };

    await saveSession(freshSession);
    setSession(freshSession);
    setWebPath('/');
    setPopupMessage(result.message || 'Password updated successfully.');

    const ok = await loadPermissions(freshSession);
    if (ok) {
      setScreen('dashboard');
    }
  };

  const onLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await clearSession();
      clearPermissions();
      setSession(null);
      setScreen('login');
      setWebPath('/');
      setPopupMessage('You have been logged out.');
    } catch (error) {
      setPopupMessage(
        error instanceof Error ? error.message : 'Unable to clear the login session.',
      );
    } finally {
      setIsLoggingOut(false);
    }
  };

  const handleUnauthorized = () => {
    clearPermissions();
    onUnauthorized();
    setScreen('login');
    setWebPath('/');
  };

  const goDashboard = () => setScreen('dashboard');

  const isInitializing =
    isRestoringSession ||
    (Boolean(session) &&
      !mustChangePassword &&
      isPermissionsLoading &&
      !permissionsLoaded &&
      screen !== 'login');
  const isLoginView =
    !isInitializing &&
    !isInactiveUserError &&
    !mustChangePassword &&
    ((screen === 'login' && !permissionsError) || !activeSession);

  let currentScreen;
  if (isInitializing) {
    currentScreen = (
      <View style={dashboardStyles.profileState}>
        <ActivityIndicator size="large" color="#0785A5" />
        <Text style={dashboardStyles.profileStateText}>
          {isRestoringSession ? 'Restoring session…' : 'Loading permissions…'}
        </Text>
      </View>
    );
  } else if (activeSession && mustChangePassword) {
    currentScreen = (
      <SetNewPasswordScreen
        session={activeSession}
        onPasswordChanged={handlePasswordChanged}
        onUnauthorized={handleUnauthorized}
        onLogout={onLogout}
        isLoggingOut={isLoggingOut}
      />
    );
  } else if (isInactiveUserError) {
    currentScreen = (
      <AccessDeniedScreen
        title="Account Inactive"
        message={permissionsError}
        onBack={() => {
          clearPermissions();
          setSession(null);
          setScreen('login');
        }}
        backLabel="Return to Login"
      />
    );
  } else if (isLoginView) {
    currentScreen = (
      <LoginPanel
        compact={narrow}
        onLoginSuccess={onLoginSuccess}
        onLoadingChange={setIsLoginLoading}
      />
    );
  } else if (permissionsError || !permissionsLoaded || !permissions) {
    currentScreen = (
      <AccessDeniedScreen
        title="Unable to Load Permissions"
        message={
          permissionsError ||
          'Permissions could not be loaded from the server. Please retry or log out.'
        }
        onRetry={() => loadPermissions(activeSession).then((ok) => ok && setScreen('dashboard'))}
        retryLabel="Retry"
        isRetrying={isPermissionsLoading}
        onLogout={onLogout}
      />
    );
  } else if (screen === 'dashboard') {
    currentScreen = (
      <PermissionRoute
        module="dashboard"
        action="view_dashboard"
        onLogout={onLogout}
      >
        <DashboardScreen
          user={activeSession.user}
          onNavigate={setScreen}
          onLogout={onLogout}
          isLoggingOut={isLoggingOut}
        />
      </PermissionRoute>
    );
  } else if (screen === 'profile') {
    currentScreen = (
      <PermissionRoute
        module="user_management"
        action="view_profile"
        onBack={goDashboard}
        onLogout={onLogout}
      >
        <ProfileScreen
          session={activeSession}
          isLoading={isRestoringSession}
          onBack={goDashboard}
        />
      </PermissionRoute>
    );
  } else if (screen === 'register-user') {
    currentScreen = (
      <PermissionRoute
        module="user_management"
        action="create_user"
        onBack={goDashboard}
        onLogout={onLogout}
      >
        <UserManagement
          session={activeSession}
          onSessionUpdate={onSessionUpdate}
          onBack={goDashboard}
          onUnauthorized={handleUnauthorized}
          onPasswordChangeRequired={onPasswordChangeRequired}
          initialTab="register"
        />
      </PermissionRoute>
    );
  } else if (screen === 'user-management') {
    currentScreen = (
      <PermissionRoute
        module="user_management"
        action="view_users"
        onBack={goDashboard}
        onLogout={onLogout}
      >
        <UserManagement
          session={activeSession}
          onSessionUpdate={onSessionUpdate}
          onBack={goDashboard}
          onUnauthorized={handleUnauthorized}
          onPasswordChangeRequired={onPasswordChangeRequired}
          initialTab="list"
        />
      </PermissionRoute>
    );
  } else if (screen === 'new-customer') {
    currentScreen = (
      <PermissionRoute
        module="customer_master"
        action="create_customer"
        onBack={goDashboard}
        onLogout={onLogout}
      >
        <NewCustomerScreen
          session={activeSession}
          onSessionUpdate={onSessionUpdate}
          onBack={goDashboard}
          onUnauthorized={handleUnauthorized}
        />
      </PermissionRoute>
    );
  } else if (screen === 'customer-list') {
    currentScreen = (
      <PermissionRoute
        module="customer_master"
        action="view_customer"
        onBack={goDashboard}
        onLogout={onLogout}
      >
        <CustomerMasterList
          session={activeSession}
          onSessionUpdate={onSessionUpdate}
          onBack={goDashboard}
          onAdd={() => {
            setCustomerMode('add');
            setCustomerId(null);
            setScreen('customer-form');
          }}
          onView={(id) => {
            setCustomerId(id);
            setScreen('customer-details');
          }}
          onUnauthorized={handleUnauthorized}
        />
      </PermissionRoute>
    );
  } else if (screen === 'customer-form') {
    currentScreen = (
      <PermissionRoute
        module="customer_master"
        action={customerMode === 'edit' ? 'update_customer' : 'create_customer'}
        onBack={() => setScreen(customerMode === 'edit' ? 'customer-details' : 'customer-list')}
        backLabel="Go Back"
        onLogout={onLogout}
      >
        <NewCustomerScreen
          session={activeSession}
          customerId={customerMode === 'edit' ? customerId : null}
          onSessionUpdate={onSessionUpdate}
          onBack={() => setScreen(customerMode === 'edit' ? 'customer-details' : 'customer-list')}
          onUnauthorized={handleUnauthorized}
        />
      </PermissionRoute>
    );
  } else if (screen === 'customer-details') {
    currentScreen = (
      <PermissionRoute
        module="customer_master"
        action="view_customer"
        onBack={() => setScreen('customer-list')}
        backLabel="Back to Customers"
        onLogout={onLogout}
      >
        <CustomerMasterDetails
          session={activeSession}
          customerId={customerId}
          onSessionUpdate={onSessionUpdate}
          onBack={() => setScreen('customer-list')}
          onEdit={() => {
            setCustomerMode('edit');
            setScreen('customer-form');
          }}
          onUnauthorized={handleUnauthorized}
        />
      </PermissionRoute>
    );
  } else if (screen === 'equipment-list') {
    currentScreen = (
      <PermissionRoute
        module="master_equipment"
        action="view_equipment"
        onBack={goDashboard}
        onLogout={onLogout}
      >
        <MasterEquipmentList
          session={activeSession}
          onSessionUpdate={onSessionUpdate}
          onBack={goDashboard}
          onAdd={() => {
            setEquipmentMode('add');
            setEquipmentId(null);
            setScreen('equipment-form');
          }}
          onView={(id) => {
            setEquipmentId(id);
            setScreen('equipment-details');
          }}
          onUnauthorized={handleUnauthorized}
        />
      </PermissionRoute>
    );
  } else if (screen === 'equipment-form') {
    currentScreen = (
      <PermissionRoute
        module="master_equipment"
        action={equipmentMode === 'edit' ? 'update_equipment' : 'create_equipment'}
        onBack={() => setScreen(equipmentMode === 'edit' ? 'equipment-details' : 'equipment-list')}
        backLabel="Go Back"
        onLogout={onLogout}
      >
        <MasterEquipmentForm
          session={activeSession}
          equipmentId={equipmentMode === 'edit' ? equipmentId : null}
          onSessionUpdate={onSessionUpdate}
          onBack={() => setScreen(equipmentMode === 'edit' ? 'equipment-details' : 'equipment-list')}
          onUnauthorized={handleUnauthorized}
        />
      </PermissionRoute>
    );
  } else if (screen === 'equipment-details') {
    currentScreen = (
      <PermissionRoute
        module="master_equipment"
        action="view_equipment"
        onBack={() => setScreen('equipment-list')}
        backLabel="Back to Equipment"
        onLogout={onLogout}
      >
        <MasterEquipmentDetails
          session={activeSession}
          equipmentId={equipmentId}
          onSessionUpdate={onSessionUpdate}
          onBack={() => setScreen('equipment-list')}
          onEdit={() => {
            setEquipmentMode('edit');
            setScreen('equipment-form');
          }}
          onUnauthorized={handleUnauthorized}
        />
      </PermissionRoute>
    );
  } else if (screen === 'work-order-list') {
    currentScreen = (
      <PermissionRoute
        module="work_orders"
        action="view_work_order"
        onBack={goDashboard}
        onLogout={onLogout}
      >
        <WorkOrderList
          session={activeSession}
          onSessionUpdate={onSessionUpdate}
          onBack={goDashboard}
          initialNotice={workOrderListNotice}
          onClearNotice={() => setWorkOrderListNotice('')}
          onAdd={() => {
            setWorkOrderMode('add');
            setWorkOrderId(null);
            setScreen('work-order-form');
          }}
          onView={(id) => {
            setWorkOrderId(id);
            setWorkOrderNotice('');
            setScreen('work-order-details');
          }}
          onEdit={(id) => {
            setWorkOrderId(id);
            setWorkOrderMode('edit');
            setScreen('work-order-form');
          }}
          onUnauthorized={handleUnauthorized}
        />
      </PermissionRoute>
    );
  } else if (screen === 'work-order-form') {
    currentScreen = (
      <PermissionRoute
        module="work_orders"
        action={workOrderMode === 'edit' ? 'update_work_order' : 'create_work_order'}
        onBack={() => setScreen(workOrderMode === 'edit' ? 'work-order-details' : 'work-order-list')}
        backLabel="Go Back"
        onLogout={onLogout}
      >
        <WorkOrderForm
          session={activeSession}
          workOrderId={workOrderMode === 'edit' ? workOrderId : null}
          onSessionUpdate={onSessionUpdate}
          onBack={() => setScreen(workOrderMode === 'edit' ? 'work-order-details' : 'work-order-list')}
          onSaved={(savedRecord, message) => {
            if (savedRecord?.id) {
              setWorkOrderId(savedRecord.id);
              setWorkOrderNotice(message || 'Work Order saved successfully.');
              setScreen('work-order-details');
            } else {
              setWorkOrderListNotice(message || 'Work Order saved successfully.');
              setScreen('work-order-list');
            }
          }}
          onUnauthorized={handleUnauthorized}
        />
      </PermissionRoute>
    );
  } else if (screen === 'work-order-details') {
    currentScreen = (
      <PermissionRoute
        module="work_orders"
        action="view_work_order"
        onBack={() => setScreen('work-order-list')}
        backLabel="Back to Work Orders"
        onLogout={onLogout}
      >
        <WorkOrderDetails
          session={activeSession}
          workOrderId={workOrderId}
          onSessionUpdate={onSessionUpdate}
          initialNotice={workOrderNotice}
          onClearNotice={() => setWorkOrderNotice('')}
          onBack={() => setScreen('work-order-list')}
          onEdit={() => {
            setWorkOrderMode('edit');
            setScreen('work-order-form');
          }}
          onDeleted={(message) => {
            setWorkOrderId(null);
            setWorkOrderListNotice(message || 'Work Order deleted successfully.');
            setScreen('work-order-list');
          }}
          onUnauthorized={handleUnauthorized}
        />
      </PermissionRoute>
    );
  } else {
    currentScreen = (
      <AccessDeniedScreen
        title="Page Not Found"
        message="The requested screen is unavailable."
        onBack={goDashboard}
        backLabel="Back to Dashboard"
        onRetry={() => refreshPermissions()}
        onLogout={onLogout}
      />
    );
  }

  const showLoginLayout = isLoginView;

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

          {showLoginLayout ? (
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

          {showLoginLayout ? <FeatureStrip compact={compact} /> : null}
        </View>
      </ScrollView>
      <ThemePopup
        visible={Boolean(popupMessage)}
        message={popupMessage}
        onDismiss={() => setPopupMessage('')}
      />
      <LogoLoader visible={isInitializing || isLoginLoading || isLoggingOut} />
    </SafeAreaView>
  );
}

export default function App() {
  const [session, setSession] = useState(null);

  const onSessionUpdate = useCallback((updatedSession) => {
    setSession(updatedSession);
    saveSession(updatedSession).catch(() => {});
  }, []);

  const onUnauthorized = useCallback(() => {
    clearSession().catch(() => {});
    setSession(null);
  }, []);

  const onInactiveUser = useCallback(() => {
    clearSession().catch(() => {});
    setSession(null);
  }, []);

  const onPasswordChangeRequired = useCallback(() => {
    setSession((current) => {
      if (!current) return current;
      const updated = {
        ...current,
        must_change_password: true,
        user: {
          ...(current.user || {}),
          must_change_password: true,
        },
      };
      saveSession(updated).catch(() => {});
      return updated;
    });
    setWebPath('/change-password');
  }, []);

  return (
    <PermissionProvider
      onSessionUpdate={onSessionUpdate}
      onUnauthorized={onUnauthorized}
      onInactiveUser={onInactiveUser}
      onPasswordChangeRequired={onPasswordChangeRequired}
    >
      <AppContent
        session={session}
        setSession={setSession}
        onSessionUpdate={onSessionUpdate}
        onUnauthorized={onUnauthorized}
        onPasswordChangeRequired={onPasswordChangeRequired}
      />
    </PermissionProvider>
  );
}
