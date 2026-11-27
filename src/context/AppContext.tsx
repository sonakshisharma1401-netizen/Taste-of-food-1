import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  MenuItem,
  CartItem,
  Order,
  OrderStatus,
  Subscription,
  UserProfile,
  ReviewFeedback,
  MealSlot,
  SubscriptionPlanType,
  DietaryType,
  CateringBooking,
  CateringPackageType,
  CateringStatus,
  BusinessSettings,
  CouponConfig,
  OWNER_INFO
} from '../types';
import {
  INITIAL_MENU_ITEMS,
  INITIAL_REVIEWS,
  DEHRADUN_CAMPUS_AREAS
} from '../data/mockData';
import {
  auth,
  db,
  createGoogleProvider,
  handleFirestoreError,
  OperationType
} from '../services/firebase';
import {
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  setPersistence,
  browserSessionPersistence,
  sendPasswordResetEmail,
  onAuthStateChanged,
  updateProfile as fbUpdateProfile,
  User as FirebaseUser
} from 'firebase/auth';
import {
  doc,
  setDoc,
  getDoc,
  getDocs,
  collection,
  updateDoc,
  deleteDoc,
  query,
  where,
  onSnapshot,
  serverTimestamp
} from 'firebase/firestore';

export const DEFAULT_COUPONS: CouponConfig[] = [
  {
    code: 'STUDENT99',
    discountPercent: 20,
    maxDiscount: 40,
    minOrder: 99,
    isActive: true,
    description: '20% off up to ₹40 on student meals'
  },
  {
    code: 'DEHRADUN50',
    discountPercent: 25,
    maxDiscount: 50,
    minOrder: 199,
    isActive: true,
    description: '25% off up to ₹50 on orders above ₹199'
  },
  {
    code: 'SONAKSHI10',
    discountPercent: 30,
    maxDiscount: 60,
    minOrder: 90,
    isActive: true,
    description: 'Welcome offer up to ₹60 off'
  }
];

export const DEFAULT_BUSINESS_SETTINGS: BusinessSettings = {
  restaurantName: 'Taste of Food',
  tagline: 'Ghar Jaisa Khana & Catering • Dehradun',
  ownerName: OWNER_INFO.name,
  phone: OWNER_INFO.mobile,
  email: OWNER_INFO.email,
  location: OWNER_INFO.location,
  websiteUrl: 'https://taste-of-food.vercel.app',
  deliveryCharge: 20,
  freeDeliveryThreshold: 199,
  gstEnabled: false,
  gstPercent: 5,
  fssaiNotice: 'Central Kitchen • Rajpur Road / Jakhan • FSSAI Food Safety Standards Compliant (Reg. In-Process)',
  referralDiscountAmount: 50,
  deliveryAreas: [...DEHRADUN_CAMPUS_AREAS],
  coupons: DEFAULT_COUPONS
};

interface CouponInfo {
  code: string;
  discountPercent: number;
  maxDiscount: number;
  minOrder: number;
}

interface AppContextType {
  // Auth & Profile
  user: UserProfile | null;
  firebaseAuthUser: FirebaseUser | null;
  isLoadingAuth: boolean;
  isLoggingInGoogle: boolean;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password?: string) => Promise<boolean>;
  signupWithEmail: (data: Partial<UserProfile> & { password?: string }) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<{ success: boolean; message: string }>;
  verifyAdminRole: (userEmail: string, uid?: string, emailVerified?: boolean) => Promise<boolean>;
  logout: () => Promise<void>;
  updateProfile: (data: Partial<UserProfile>) => Promise<void>;
  addSavedAddress: (label: string, address: string, area: string) => Promise<void>;
  removeSavedAddress: (addressId: string) => Promise<void>;

  // Registered Customers (Owner Only)
  registeredUsers: UserProfile[];
  updateCustomerOffer: (
    customerId: string,
    updates: {
      customDiscountPercent?: number;
      referralCredits?: number;
      studentOfferNote?: string;
    }
  ) => Promise<void>;

  // Business Settings (Owner Editable, Live Synced)
  businessSettings: BusinessSettings;
  updateBusinessSettings: (updates: Partial<BusinessSettings>) => Promise<void>;

  // Menu items (Firestore + local)
  menuItems: MenuItem[];
  addMenuItem: (item: Omit<MenuItem, 'id' | 'rating' | 'reviewCount'>) => Promise<void>;
  updateMenuItem: (id: string, item: Partial<MenuItem>) => Promise<void>;
  deleteMenuItem: (id: string) => Promise<void>;
  toggleItemAvailability: (id: string) => Promise<void>;
  resetMenuToDefault: () => Promise<void>;

  // Cart
  cart: CartItem[];
  addToCart: (item: MenuItem, quantity?: number) => void;
  updateCartQuantity: (itemId: string, delta: number) => void;
  removeFromCart: (itemId: string) => void;
  clearCart: () => void;
  cartCount: number;
  cartSubtotal: number;
  deliveryCharge: number;
  gstAmount: number;
  discountAmount: number;
  cartTotal: number;
  coupon: CouponInfo | null;
  applyCoupon: (code: string) => { success: boolean; message: string };
  removeCoupon: () => void;

  // Orders
  orders: Order[];
  placeOrder: (orderPayload: {
    customerName: string;
    phone: string;
    email: string;
    hostelName: string;
    roomNumber?: string;
    address: string;
    area: string;
    deliveryInstructions?: string;
    paymentMethod: 'cod' | 'upi_demo';
    paymentStatus?: 'Pending' | 'Paid (Razorpay)' | 'Cash on Delivery' | 'Payment Failed' | 'Paid (Demo)';
    transactionId?: string;
  }) => Promise<Order>;
  updateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  getUserOrders: () => Order[];

  // Subscriptions
  subscriptions: Subscription[];
  createSubscription: (payload: {
    planType: SubscriptionPlanType;
    planTitle: string;
    mealSlot: MealSlot;
    dietary: DietaryType;
    totalDays: number;
    pricePerDay: number;
    deliveryAddress: string;
    area: string;
    hostelName: string;
    phone: string;
  }) => Promise<Subscription>;
  toggleSubscriptionPause: (subId: string) => Promise<void>;
  getUserSubscriptions: () => Subscription[];

  // Birthday Party & Catering Bookings
  cateringBookings: CateringBooking[];
  createCateringBooking: (payload: {
    clientName: string;
    phone: string;
    email: string;
    packageType: CateringPackageType;
    packageTitle: string;
    guestCount: number;
    eventDate: string;
    eventTime: string;
    eventLocation: string;
    eventType: 'Birthday Party' | 'Hostel College Fest' | 'Farewell / Freshers' | 'Other Celebration';
    selectedStarters: string[];
    selectedMains: string[];
    selectedBreads: string[];
    selectedDesserts: string[];
    specialRequests?: string;
    estimatedBudget: number;
  }) => Promise<CateringBooking>;
  updateCateringStatus: (bookingId: string, status: CateringStatus) => Promise<void>;
  getUserCateringBookings: () => CateringBooking[];

  // Reviews
  feedbacks: ReviewFeedback[];
  addFeedback: (feedback: Omit<ReviewFeedback, 'id' | 'date'>) => Promise<void>;
  deleteFeedback: (feedbackId: string) => Promise<void>;

  // Refresh sync
  refreshFirestoreSync: () => Promise<void>;

  // Toast / notification
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

// Authorized Owner/Admin emails
export const ADMIN_EMAILS = [
  'sonakshisharma1401@gmail.com',
  'sonakshisharma1099@gmail.com',
  'admin@tasteoffood.in'
];

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseAuthUser, setFirebaseAuthUser] = useState<FirebaseUser | null>(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [isLoggingInGoogle, setIsLoggingInGoogle] = useState(false);
  const pendingSignupRef = useRef<Partial<UserProfile> | null>(null);

  // User profile is strictly sourced from verified Firebase Auth sessions
  const [user, setUser] = useState<UserProfile | null>(null);

  // Business Settings (synced from Firestore /settings/business)
  const [businessSettings, setBusinessSettings] = useState<BusinessSettings>(() => {
    const saved = localStorage.getItem('tof_settings');
    if (saved) {
      try {
        return { ...DEFAULT_BUSINESS_SETTINGS, ...JSON.parse(saved) };
      } catch {
        return DEFAULT_BUSINESS_SETTINGS;
      }
    }
    return DEFAULT_BUSINESS_SETTINGS;
  });

  // Registered Users (Owner only, loaded from Firestore /users)
  const [registeredUsers, setRegisteredUsers] = useState<UserProfile[]>([]);

  // Public Menu items
  const [menuItems, setMenuItems] = useState<MenuItem[]>(() => {
    const saved = localStorage.getItem('tof_menu');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return INITIAL_MENU_ITEMS;
      }
    }
    return INITIAL_MENU_ITEMS;
  });

  // Cart (local persistence)
  const [cart, setCart] = useState<CartItem[]>(() => {
    const saved = localStorage.getItem('tof_cart');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return [];
      }
    }
    return [];
  });

  // Real Firestore orders, subscriptions, and catering bookings (no fake demo numbers)
  const [orders, setOrders] = useState<Order[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [cateringBookings, setCateringBookings] = useState<CateringBooking[]>([]);

  // Reviews
  const [feedbacks, setFeedbacks] = useState<ReviewFeedback[]>(() => {
    const saved = localStorage.getItem('tof_feedbacks');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return INITIAL_REVIEWS;
      }
    }
    return INITIAL_REVIEWS;
  });

  const [coupon, setCoupon] = useState<CouponInfo | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  // Clear any legacy localStorage user cache so no session ever auto-hydrates locally
  useEffect(() => {
    localStorage.removeItem('tof_user');
  }, []);

  useEffect(() => {
    localStorage.setItem('tof_menu', JSON.stringify(menuItems));
  }, [menuItems]);

  useEffect(() => {
    localStorage.setItem('tof_cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem('tof_feedbacks', JSON.stringify(feedbacks));
  }, [feedbacks]);

  useEffect(() => {
    localStorage.setItem('tof_settings', JSON.stringify(businessSettings));
  }, [businessSettings]);

  const verifyAdminRole = useCallback(
    async (userEmail: string, uid?: string, emailVerified?: boolean): Promise<boolean> => {
      const emailLower = (userEmail || '').toLowerCase().trim();
      if (uid) {
        try {
          const snap = await getDoc(doc(db, 'admins', uid));
          if (snap.exists()) return true;
        } catch {
          // Normal customers do not have read access to /admins/{uid}
        }
      }
      if (ADMIN_EMAILS.includes(emailLower) && emailVerified === true) {
        return true;
      }
      return false;
    },
    []
  );

  // Public real-time listeners (products, reviews, business settings)
  useEffect(() => {
    const unsubProducts = onSnapshot(
      collection(db, 'products'),
      (snap) => {
        if (!snap.empty) {
          const items: MenuItem[] = [];
          snap.forEach((d) => items.push(d.data() as MenuItem));
          setMenuItems(items);
        }
      },
      (err) => {
        console.warn('Products listener notice:', err?.message);
      }
    );

    const unsubReviews = onSnapshot(
      collection(db, 'reviews'),
      (snap) => {
        if (!snap.empty) {
          const revs: ReviewFeedback[] = [];
          snap.forEach((d) => revs.push(d.data() as ReviewFeedback));
          setFeedbacks(revs);
        }
      },
      (err) => {
        console.warn('Reviews listener notice:', err?.message);
      }
    );

    const unsubSettings = onSnapshot(
      doc(db, 'settings', 'business'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<BusinessSettings>;
          setBusinessSettings((prev) => ({
            ...DEFAULT_BUSINESS_SETTINGS,
            ...prev,
            ...data
          }));
        }
      },
      (err) => {
        console.warn('Settings listener notice:', err?.message);
      }
    );

    return () => {
      unsubProducts();
      unsubReviews();
      unsubSettings();
    };
  }, []);

  // Listen to Firebase Auth state & attach scoped Firestore listeners
  useEffect(() => {
    let unsubOrders: (() => void) | null = null;
    let unsubSubs: (() => void) | null = null;
    let unsubCatering: (() => void) | null = null;
    let unsubUsers: (() => void) | null = null;

    const cleanupPrivateListeners = () => {
      if (unsubOrders) { unsubOrders(); unsubOrders = null; }
      if (unsubSubs) { unsubSubs(); unsubSubs = null; }
      if (unsubCatering) { unsubCatering(); unsubCatering = null; }
      if (unsubUsers) { unsubUsers(); unsubUsers = null; }
    };

    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      cleanupPrivateListeners();
      setFirebaseAuthUser(fbUser);

      if (!fbUser) {
        setRegisteredUsers([]);
        setOrders([]);
        setSubscriptions([]);
        setCateringBookings([]);
        setUser(null);
        localStorage.removeItem('tof_user');
        setIsLoadingAuth(false);
        return;
      }

      const isAdmin = await verifyAdminRole(
        fbUser.email || '',
        fbUser.uid,
        fbUser.emailVerified
      );

      const authProvider: 'google' | 'password' = fbUser.providerData?.some(
        (p) => p.providerId === 'google.com'
      )
        ? 'google'
        : 'password';

      const userDocRef = doc(db, 'users', fbUser.uid);
      let userExists = false;
      let existingProfile: Partial<UserProfile> = {};
      try {
        const userSnap = await getDoc(userDocRef);
        if (userSnap.exists()) {
          userExists = true;
          existingProfile = userSnap.data() as Partial<UserProfile>;
        }
      } catch (err) {
        console.warn('User profile read notice:', err);
      }

      const signupSeed = pendingSignupRef.current;
      pendingSignupRef.current = null;

      let resolvedProfile: UserProfile;

      if (!userExists) {
        const defaultArea = isAdmin
          ? 'Rajpur Road / Jakhan'
          : businessSettings.deliveryAreas[0] || DEHRADUN_CAMPUS_AREAS[0];
        const fallbackAvatar =
          'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80';

        const initialDocPayload: Record<string, unknown> = {
          id: fbUser.uid,
          uid: fbUser.uid,
          name:
            signupSeed?.name ||
            fbUser.displayName ||
            fbUser.email?.split('@')[0] ||
            'Taste of Food Customer',
          email: fbUser.email || signupSeed?.email || '',
          phone: signupSeed?.phone || fbUser.phoneNumber || (isAdmin ? OWNER_INFO.mobile : ''),
          collegeOrHostel:
            signupSeed?.collegeOrHostel || (isAdmin ? 'Taste of Food Central Kitchen' : ''),
          roomNumber: signupSeed?.roomNumber || '',
          area: signupSeed?.area || defaultArea,
          deliveryAddress:
            signupSeed?.deliveryAddress ||
            (isAdmin ? 'Taste of Food Central Kitchen, Rajpur Road, Dehradun' : ''),
          role: isAdmin ? 'admin' : 'student',
          authProvider,
          accountStatus: 'active',
          avatarUrl: fbUser.photoURL || fallbackAvatar,
          photoURL: fbUser.photoURL || '',
          referralCode: signupSeed?.referralCode || `TOF${fbUser.uid.substring(0, 5).toUpperCase()}`,
          referralCredits: 0,
          customDiscountPercent: 0,
          studentOfferNote: '',
          savedAddresses: signupSeed?.savedAddresses || []
        };

        resolvedProfile = {
          ...(initialDocPayload as unknown as UserProfile),
          createdAt: fbUser.metadata?.creationTime || new Date().toISOString()
        };

        try {
          await setDoc(
            userDocRef,
            {
              ...initialDocPayload,
              createdAt: serverTimestamp(),
              registrationTimestamp: serverTimestamp(),
              lastLoginAt: serverTimestamp()
            },
            { merge: true }
          );
        } catch (err) {
          console.warn('Firestore initial user profile sync notice:', err);
        }
      } else {
        const fallbackAvatar =
          'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80';
        const resolvedAvatar = fbUser.photoURL || existingProfile.avatarUrl || fallbackAvatar;

        resolvedProfile = {
          id: fbUser.uid,
          uid: fbUser.uid,
          name:
            existingProfile.name ||
            fbUser.displayName ||
            fbUser.email?.split('@')[0] ||
            'Taste of Food Customer',
          email: fbUser.email || existingProfile.email || '',
          phone: existingProfile.phone || fbUser.phoneNumber || (isAdmin ? OWNER_INFO.mobile : ''),
          collegeOrHostel:
            existingProfile.collegeOrHostel ||
            (isAdmin ? 'Taste of Food Central Kitchen' : ''),
          roomNumber: existingProfile.roomNumber || '',
          area:
            existingProfile.area ||
            (isAdmin ? 'Rajpur Road / Jakhan' : businessSettings.deliveryAreas[0] || DEHRADUN_CAMPUS_AREAS[0]),
          deliveryAddress:
            existingProfile.deliveryAddress ||
            (isAdmin ? 'Taste of Food Central Kitchen, Rajpur Road, Dehradun' : ''),
          role: isAdmin ? 'admin' : 'student',
          authProvider: existingProfile.authProvider || authProvider,
          accountStatus: existingProfile.accountStatus || 'active',
          avatarUrl: resolvedAvatar,
          photoURL: fbUser.photoURL || existingProfile.photoURL || '',
          referralCode:
            existingProfile.referralCode || `TOF${fbUser.uid.substring(0, 5).toUpperCase()}`,
          referralCredits: existingProfile.referralCredits ?? 0,
          customDiscountPercent: existingProfile.customDiscountPercent ?? 0,
          studentOfferNote: existingProfile.studentOfferNote || '',
          createdAt:
            existingProfile.createdAt ||
            fbUser.metadata?.creationTime ||
            new Date().toISOString(),
          registrationTimestamp: existingProfile.registrationTimestamp,
          savedAddresses: existingProfile.savedAddresses || []
        };

        // Never overwrite existing profile info on returning login; update login audit fields only
        const returningUpdate: Record<string, unknown> = {
          lastLoginAt: serverTimestamp(),
          authProvider
        };
        if (fbUser.email) {
          returningUpdate.email = fbUser.email;
        }
        if (fbUser.photoURL) {
          returningUpdate.photoURL = fbUser.photoURL;
          if (!existingProfile.avatarUrl || existingProfile.avatarUrl.includes('googleusercontent.com')) {
            returningUpdate.avatarUrl = fbUser.photoURL;
          }
        }

        try {
          await setDoc(userDocRef, returningUpdate, { merge: true });
        } catch (err) {
          console.warn('Firestore returning login update notice:', err);
        }
      }

      setUser(resolvedProfile);
      setIsLoadingAuth(false);

      // Attach scoped real-time Firestore listeners based on verified role
      if (isAdmin) {
        unsubOrders = onSnapshot(
          collection(db, 'orders'),
          (snap) => {
            const list: Order[] = [];
            snap.forEach((d) => list.push(d.data() as Order));
            list.sort((a, b) => (b.createdAtTimestamp || 0) - (a.createdAtTimestamp || 0));
            setOrders(list);
          },
          (err) => console.warn('Admin orders listener error:', err)
        );

        unsubSubs = onSnapshot(
          collection(db, 'subscriptions'),
          (snap) => {
            const list: Subscription[] = [];
            snap.forEach((d) => list.push(d.data() as Subscription));
            setSubscriptions(list);
          },
          (err) => console.warn('Admin subscriptions listener error:', err)
        );

        unsubCatering = onSnapshot(
          collection(db, 'partyBookings'),
          (snap) => {
            const list: CateringBooking[] = [];
            snap.forEach((d) => list.push(d.data() as CateringBooking));
            setCateringBookings(list);
          },
          (err) => console.warn('Admin catering listener error:', err)
        );

        unsubUsers = onSnapshot(
          collection(db, 'users'),
          (snap) => {
            const list: UserProfile[] = [];
            snap.forEach((d) => {
              const data = d.data() as UserProfile;
              list.push({ ...data, id: d.id });
            });
            setRegisteredUsers(list);
          },
          (err) => console.warn('Admin users listener error:', err)
        );
      } else {
        // Customer / Student scoped queries (matches Firestore rules)
        unsubOrders = onSnapshot(
          query(collection(db, 'orders'), where('userId', '==', fbUser.uid)),
          (snap) => {
            const list: Order[] = [];
            snap.forEach((d) => list.push(d.data() as Order));
            list.sort((a, b) => (b.createdAtTimestamp || 0) - (a.createdAtTimestamp || 0));
            setOrders(list);
          },
          (err) => console.warn('Customer orders listener error:', err)
        );

        unsubSubs = onSnapshot(
          query(collection(db, 'subscriptions'), where('userId', '==', fbUser.uid)),
          (snap) => {
            const list: Subscription[] = [];
            snap.forEach((d) => list.push(d.data() as Subscription));
            setSubscriptions(list);
          },
          (err) => console.warn('Customer subscriptions listener error:', err)
        );

        unsubCatering = onSnapshot(
          query(collection(db, 'partyBookings'), where('userId', '==', fbUser.uid)),
          (snap) => {
            const list: CateringBooking[] = [];
            snap.forEach((d) => list.push(d.data() as CateringBooking));
            setCateringBookings(list);
          },
          (err) => console.warn('Customer catering listener error:', err)
        );

        setRegisteredUsers([]);
      }
    });

    return () => {
      cleanupPrivateListeners();
      unsubAuth();
    };
  }, [verifyAdminRole]);

  const refreshFirestoreSync = async () => {
    try {
      const prodSnap = await getDocs(collection(db, 'products'));
      if (!prodSnap.empty) {
        const items: MenuItem[] = [];
        prodSnap.forEach((d) => items.push(d.data() as MenuItem));
        setMenuItems(items);
      }
      if (user?.role === 'admin' && firebaseAuthUser) {
        const [ordSnap, subSnap, catSnap, usrSnap] = await Promise.all([
          getDocs(collection(db, 'orders')),
          getDocs(collection(db, 'subscriptions')),
          getDocs(collection(db, 'partyBookings')),
          getDocs(collection(db, 'users'))
        ]);
        const ords: Order[] = [];
        ordSnap.forEach((d) => ords.push(d.data() as Order));
        ords.sort((a, b) => (b.createdAtTimestamp || 0) - (a.createdAtTimestamp || 0));
        setOrders(ords);

        const subs: Subscription[] = [];
        subSnap.forEach((d) => subs.push(d.data() as Subscription));
        setSubscriptions(subs);

        const cats: CateringBooking[] = [];
        catSnap.forEach((d) => cats.push(d.data() as CateringBooking));
        setCateringBookings(cats);

        const usrs: UserProfile[] = [];
        usrSnap.forEach((d) => usrs.push({ ...(d.data() as UserProfile), id: d.id }));
        setRegisteredUsers(usrs);
      }
      showToast('Synced live data with Cloud Firestore!');
    } catch (err: any) {
      console.warn('Refresh sync notice:', err);
      showToast('Sync completed with cached state.');
    }
  };

  // AUTH METHODS
  const loginWithGoogle = async () => {
    setIsLoggingInGoogle(true);
    try {
      await setPersistence(auth, browserSessionPersistence);
      if (auth.currentUser) {
        await signOut(auth);
      }
      const freshGoogleProvider = createGoogleProvider();
      const res = await signInWithPopup(auth, freshGoogleProvider);
      const isAdmin = await verifyAdminRole(
        res.user.email || '',
        res.user.uid,
        res.user.emailVerified
      );
      showToast(
        isAdmin
          ? `Welcome back, Owner ${res.user.displayName || OWNER_INFO.name}!`
          : `Welcome to Taste of Food, ${res.user.displayName || 'Friend'}!`
      );
    } catch (err: any) {
      console.error('Google sign-in error:', err);
      let msg = err?.message || 'Google Sign-In failed. Please try again.';
      switch (err?.code) {
        case 'auth/popup-closed-by-user':
          msg = 'Google sign-in was cancelled before completion. Please try again.';
          break;
        case 'auth/cancelled-popup-request':
          msg = 'A sign-in window is already open. Please finish signing in there.';
          break;
        case 'auth/popup-blocked':
          msg =
            'Your browser blocked the Google sign-in popup. Please allow popups for this site and tap Continue with Google again.';
          break;
        case 'auth/unauthorized-domain':
          msg =
            'This website domain is not yet added to Firebase Authorized Domains. Please contact the Taste of Food owner.';
          break;
        case 'auth/network-request-failed':
          msg = 'Network connection error during Google sign-in. Please check your internet and retry.';
          break;
        case 'auth/operation-not-allowed':
          msg = 'Google Sign-In is not currently enabled in Firebase Authentication.';
          break;
      }
      showToast(msg);
      throw new Error(msg);
    } finally {
      setIsLoggingInGoogle(false);
    }
  };

  const loginWithEmail = async (email: string, password?: string): Promise<boolean> => {
    if (!email.trim() || !password) {
      throw new Error('Please enter both email and password.');
    }
    try {
      await setPersistence(auth, browserSessionPersistence);
      if (auth.currentUser) {
        await signOut(auth);
      }
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const isAdmin = await verifyAdminRole(
        cred.user.email || '',
        cred.user.uid,
        cred.user.emailVerified
      );
      if (ADMIN_EMAILS.includes(email.toLowerCase().trim()) && !isAdmin) {
        showToast('Owner email signed in. Note: verify email or use Google Sign-In for full owner Firestore permissions.');
      } else {
        showToast(`Welcome back, ${cred.user.displayName || email.split('@')[0]}!`);
      }
      return true;
    } catch (e: any) {
      console.warn('Firebase email login error:', e);
      let msg = 'Invalid email or password.';
      if (e?.code === 'auth/user-not-found' || e?.code === 'auth/invalid-credential') {
        msg = 'Invalid email or password. Please check your credentials.';
      } else if (e?.code === 'auth/wrong-password') {
        msg = 'Incorrect password. Try resetting it via "Forgot Password?".';
      } else if (e?.code === 'auth/too-many-requests') {
        msg = 'Too many failed login attempts. Please wait a few minutes.';
      } else if (e?.message) {
        msg = e.message;
      }
      throw new Error(msg);
    }
  };

  const signupWithEmail = async (data: Partial<UserProfile> & { password?: string }) => {
    if (!data.email || !data.password || data.password.length < 6) {
      throw new Error('Please provide a valid email and a password of at least 6 characters.');
    }

    await setPersistence(auth, browserSessionPersistence);
    if (auth.currentUser) {
      await signOut(auth);
    }

    const defaultArea = data.area || businessSettings.deliveryAreas[0] || DEHRADUN_CAMPUS_AREAS[0];
    const seedSavedAddresses = data.deliveryAddress
      ? [
          {
            id: 'addr-primary',
            label: 'Default Hostel',
            address: data.deliveryAddress,
            area: defaultArea
          }
        ]
      : [];

    pendingSignupRef.current = {
      name: data.name || 'Taste of Food Customer',
      email: data.email.trim(),
      phone: data.phone || '',
      collegeOrHostel: data.collegeOrHostel || '',
      roomNumber: data.roomNumber || '',
      area: defaultArea,
      deliveryAddress: data.deliveryAddress || '',
      savedAddresses: seedSavedAddresses
    };

    const cred = await createUserWithEmailAndPassword(auth, data.email.trim(), data.password);
    if (data.name) {
      try {
        await fbUpdateProfile(cred.user, { displayName: data.name });
      } catch {}
    }

    const userDocRef = doc(db, 'users', cred.user.uid);
    const newUserDoc: Record<string, unknown> = {
      id: cred.user.uid,
      uid: cred.user.uid,
      name: data.name || 'Taste of Food Customer',
      email: data.email.trim(),
      phone: data.phone || '',
      collegeOrHostel: data.collegeOrHostel || '',
      roomNumber: data.roomNumber || '',
      area: defaultArea,
      deliveryAddress: data.deliveryAddress || '',
      role: 'student',
      authProvider: 'password',
      accountStatus: 'active',
      referralCode: `TOF${cred.user.uid.substring(0, 5).toUpperCase()}`,
      referralCredits: 0,
      customDiscountPercent: 0,
      studentOfferNote: '',
      savedAddresses: seedSavedAddresses
    };

    try {
      // Avoid race with onAuthStateChanged: only create if doc does not exist yet and onAuthStateChanged hasn't claimed pendingSignupRef
      const snap = await getDoc(userDocRef);
      if (!snap.exists() && pendingSignupRef.current) {
        pendingSignupRef.current = null;
        await setDoc(
          userDocRef,
          {
            ...newUserDoc,
            createdAt: serverTimestamp(),
            registrationTimestamp: serverTimestamp(),
            lastLoginAt: serverTimestamp()
          },
          { merge: true }
        );
      }
    } catch (e) {
      handleFirestoreError(e, OperationType.CREATE, `users/${cred.user.uid}`);
    }

    setUser({
      ...(newUserDoc as unknown as UserProfile),
      createdAt: new Date().toISOString()
    });
    showToast('Account created successfully! Welcome to Taste of Food.');
  };

  const sendPasswordReset = async (email: string): Promise<{ success: boolean; message: string }> => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
      showToast(`Password reset link sent to ${email}!`);
      return {
        success: true,
        message: `Password reset instructions sent to ${email}. Please check your inbox and spam folder.`
      };
    } catch (err: any) {
      console.warn('Password reset notice:', err);
      const msg = err?.message || 'Could not send reset link. Please check the email address.';
      return { success: false, message: msg };
    }
  };

  const logout = async () => {
    pendingSignupRef.current = null;
    try {
      await signOut(auth);
    } catch (err) {
      console.warn('Firebase signOut notice:', err);
    }
    setFirebaseAuthUser(null);
    setUser(null);
    setOrders([]);
    setSubscriptions([]);
    setCateringBookings([]);
    setRegisteredUsers([]);
    localStorage.removeItem('tof_user');
    showToast('Signed out successfully. You can now sign in with another account.');
  };

  const updateProfile = async (data: Partial<UserProfile>) => {
    if (!user || !firebaseAuthUser) {
      showToast('Please sign in to update your profile.');
      return;
    }
    // Strip protected / immutable fields so rules & integrity hold strictly
    const allowedUpdates: Partial<UserProfile> = {};
    if (typeof data.name === 'string') allowedUpdates.name = data.name.trim();
    if (typeof data.phone === 'string') allowedUpdates.phone = data.phone.trim();
    if (typeof data.collegeOrHostel === 'string') allowedUpdates.collegeOrHostel = data.collegeOrHostel.trim();
    if (typeof data.roomNumber === 'string') allowedUpdates.roomNumber = data.roomNumber.trim();
    if (typeof data.area === 'string') allowedUpdates.area = data.area.trim();
    if (typeof data.deliveryAddress === 'string') allowedUpdates.deliveryAddress = data.deliveryAddress.trim();

    const updated = { ...user, ...allowedUpdates };
    setUser(updated);

    try {
      await updateDoc(doc(db, 'users', firebaseAuthUser.uid), allowedUpdates);
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, `users/${firebaseAuthUser.uid}`);
    }
    showToast('Profile updated successfully.');
  };

  const addSavedAddress = async (label: string, address: string, area: string) => {
    if (!user || !firebaseAuthUser) return;
    const newAddr = {
      id: `addr-${Date.now()}`,
      label,
      address,
      area
    };
    const updatedList = [...(user.savedAddresses || []), newAddr];
    const updatedUser = { ...user, savedAddresses: updatedList };
    setUser(updatedUser);
    try {
      await updateDoc(doc(db, 'users', firebaseAuthUser.uid), { savedAddresses: updatedList });
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, `users/${firebaseAuthUser.uid}`);
    }
    showToast(`Saved address "${label}"!`);
  };

  const removeSavedAddress = async (addressId: string) => {
    if (!user || !firebaseAuthUser) return;
    const updatedList = (user.savedAddresses || []).filter((a) => a.id !== addressId);
    const updatedUser = { ...user, savedAddresses: updatedList };
    setUser(updatedUser);
    try {
      await updateDoc(doc(db, 'users', firebaseAuthUser.uid), { savedAddresses: updatedList });
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, `users/${firebaseAuthUser.uid}`);
    }
    showToast('Address removed.');
  };

  // OWNER: CUSTOMER OFFER MANAGEMENT
  const updateCustomerOffer = async (
    customerId: string,
    updates: {
      customDiscountPercent?: number;
      referralCredits?: number;
      studentOfferNote?: string;
    }
  ) => {
    if (user?.role !== 'admin' || !firebaseAuthUser) {
      showToast('Unauthorized: Only the owner can update customer offers.');
      return;
    }
    setRegisteredUsers((prev) =>
      prev.map((u) => (u.id === customerId ? { ...u, ...updates } : u))
    );
    try {
      await updateDoc(doc(db, 'users', customerId), updates);
      showToast('Customer student offer & referral credits updated!');
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, `users/${customerId}`);
    }
  };

  // OWNER: BUSINESS SETTINGS
  const updateBusinessSettings = async (updates: Partial<BusinessSettings>) => {
    if (user?.role !== 'admin' || !firebaseAuthUser) {
      showToast('Unauthorized: Only the owner can update business settings.');
      return;
    }
    const nextSettings: BusinessSettings = {
      ...businessSettings,
      ...updates,
      updatedAt: new Date().toISOString()
    };
    setBusinessSettings(nextSettings);
    try {
      await setDoc(doc(db, 'settings', 'business'), nextSettings, { merge: true });
      showToast('Business settings saved to Cloud Firestore!');
    } catch (e) {
      handleFirestoreError(e, OperationType.WRITE, 'settings/business');
    }
  };

  // MENU METHODS
  const addMenuItem = async (item: Omit<MenuItem, 'id' | 'rating' | 'reviewCount'>) => {
    if (user?.role !== 'admin' || !firebaseAuthUser) {
      showToast('Unauthorized: Owner authentication required.');
      return;
    }
    const newItem: MenuItem = {
      ...item,
      id: `item-${Date.now()}`,
      rating: 4.8,
      reviewCount: 1
    };
    setMenuItems((prev) => [newItem, ...prev]);

    try {
      await setDoc(doc(db, 'products', newItem.id), newItem);
      await setDoc(doc(db, 'menuItems', newItem.id), newItem);
    } catch (e) {
      handleFirestoreError(e, OperationType.CREATE, `products/${newItem.id}`);
    }
    showToast(`Added "${item.name}" to menu!`);
  };

  const updateMenuItem = async (id: string, updatedFields: Partial<MenuItem>) => {
    if (user?.role !== 'admin' || !firebaseAuthUser) {
      showToast('Unauthorized: Owner authentication required.');
      return;
    }
    setMenuItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...updatedFields } : item))
    );

    try {
      await setDoc(doc(db, 'products', id), updatedFields, { merge: true });
      await setDoc(doc(db, 'menuItems', id), updatedFields, { merge: true });
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, `products/${id}`);
    }
    showToast('Menu item updated.');
  };

  const deleteMenuItem = async (id: string) => {
    if (user?.role !== 'admin' || !firebaseAuthUser) {
      showToast('Unauthorized: Owner authentication required.');
      return;
    }
    setMenuItems((prev) => prev.filter((item) => item.id !== id));
    try {
      await deleteDoc(doc(db, 'products', id));
      await deleteDoc(doc(db, 'menuItems', id));
    } catch (e) {
      handleFirestoreError(e, OperationType.DELETE, `products/${id}`);
    }
    showToast('Menu item removed.');
  };

  const toggleItemAvailability = async (id: string) => {
    if (user?.role !== 'admin' || !firebaseAuthUser) {
      showToast('Unauthorized: Owner authentication required.');
      return;
    }
    const currentItem = menuItems.find((m) => m.id === id);
    const newStatus = currentItem ? !currentItem.isAvailable : true;
    setMenuItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, isAvailable: newStatus } : item))
    );
    try {
      await setDoc(doc(db, 'products', id), { isAvailable: newStatus }, { merge: true });
      await setDoc(doc(db, 'menuItems', id), { isAvailable: newStatus }, { merge: true });
      showToast(`Item marked as ${newStatus ? 'Available (In Stock)' : 'Sold Out'}.`);
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, `products/${id}`);
    }
  };

  const resetMenuToDefault = async () => {
    if (user?.role !== 'admin' || !firebaseAuthUser) {
      showToast('Unauthorized: Owner authentication required.');
      return;
    }
    setMenuItems(INITIAL_MENU_ITEMS);
    for (const item of INITIAL_MENU_ITEMS) {
      try {
        await setDoc(doc(db, 'products', item.id), item);
        await setDoc(doc(db, 'menuItems', item.id), item);
      } catch {}
    }
    showToast('Synced default homestyle menu items to Firestore.');
  };

  // CART METHODS
  const addToCart = (item: MenuItem, quantity = 1) => {
    if (!item.isAvailable) {
      showToast(`${item.name} is currently sold out!`);
      return;
    }
    setCart((prev) => {
      const existing = prev.find((ci) => ci.item.id === item.id);
      if (existing) {
        return prev.map((ci) =>
          ci.item.id === item.id ? { ...ci, quantity: ci.quantity + quantity } : ci
        );
      }
      return [...prev, { item, quantity }];
    });
    showToast(`Added ${item.name} to cart!`);
  };

  const updateCartQuantity = (itemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((ci) => {
          if (ci.item.id === itemId) {
            const newQty = ci.quantity + delta;
            return newQty > 0 ? { ...ci, quantity: newQty } : null;
          }
          return ci;
        })
        .filter(Boolean) as CartItem[]
    );
  };

  const removeFromCart = (itemId: string) => {
    setCart((prev) => prev.filter((ci) => ci.item.id !== itemId));
    showToast('Item removed from cart.');
  };

  const clearCart = () => {
    setCart([]);
    setCoupon(null);
  };

  const cartCount = cart.reduce((sum, ci) => sum + ci.quantity, 0);
  const cartSubtotal = cart.reduce((sum, ci) => sum + ci.item.price * ci.quantity, 0);
  const deliveryCharge =
    cartSubtotal === 0
      ? 0
      : cartSubtotal >= businessSettings.freeDeliveryThreshold
      ? 0
      : businessSettings.deliveryCharge;

  let discountAmount = 0;
  if (coupon && cartSubtotal >= coupon.minOrder) {
    discountAmount = Math.min(
      Math.round((cartSubtotal * coupon.discountPercent) / 100),
      coupon.maxDiscount
    );
  }

  const taxableAmount = Math.max(0, cartSubtotal - discountAmount);
  const gstAmount = businessSettings.gstEnabled
    ? Math.round((taxableAmount * businessSettings.gstPercent) / 100)
    : 0;

  const cartTotal = Math.max(0, cartSubtotal + deliveryCharge + gstAmount - discountAmount);

  const applyCoupon = (code: string) => {
    const upper = code.trim().toUpperCase();
    const activeCoupons = businessSettings.coupons.filter((c) => c.isActive);
    const matched = activeCoupons.find((c) => c.code.toUpperCase() === upper);

    if (matched) {
      if (cartSubtotal < matched.minOrder) {
        return {
          success: false,
          message: `Minimum cart value for ${matched.code} is ₹${matched.minOrder}`
        };
      }
      setCoupon({
        code: matched.code,
        discountPercent: matched.discountPercent,
        maxDiscount: matched.maxDiscount,
        minOrder: matched.minOrder
      });
      return {
        success: true,
        message: `Coupon ${matched.code} applied! ${matched.discountPercent}% discount (up to ₹${matched.maxDiscount}) granted.`
      };
    }

    if (upper === 'FIRSTMEAL') {
      const c = { code: 'FIRSTMEAL', discountPercent: 30, maxDiscount: 60, minOrder: 90 };
      if (cartSubtotal < c.minOrder) {
        return { success: false, message: 'Minimum order value for FIRSTMEAL is ₹90' };
      }
      setCoupon(c);
      return { success: true, message: 'Welcome offer FIRSTMEAL applied! Up to ₹60 off.' };
    }

    const suggestions = activeCoupons.map((c) => c.code).join(', ') || 'STUDENT99';
    return { success: false, message: `Invalid or inactive promo code. Try ${suggestions}` };
  };

  const removeCoupon = () => {
    setCoupon(null);
    showToast('Promo code removed.');
  };

  // ORDER METHODS
  const placeOrder = async (orderPayload: {
    customerName: string;
    phone: string;
    email: string;
    hostelName: string;
    roomNumber?: string;
    address: string;
    area: string;
    deliveryInstructions?: string;
    paymentMethod: 'cod' | 'upi_demo';
    paymentStatus?: 'Pending' | 'Paid (Razorpay)' | 'Cash on Delivery' | 'Payment Failed' | 'Paid (Demo)';
    transactionId?: string;
  }): Promise<Order> => {
    if (!firebaseAuthUser?.uid) {
      const authErr = new Error('Please sign in with Google or email before placing your order.');
      showToast(authErr.message);
      throw authErr;
    }

    const now = Date.now();
    const newOrder: Order = {
      id: `TOF-${Math.floor(10000 + Math.random() * 90000)}`,
      userId: firebaseAuthUser.uid,
      customerName: orderPayload.customerName.trim(),
      phone: orderPayload.phone.trim(),
      email: orderPayload.email.trim(),
      hostelName: orderPayload.hostelName.trim(),
      ...(orderPayload.roomNumber?.trim() ? { roomNumber: orderPayload.roomNumber.trim() } : {}),
      address: orderPayload.address.trim(),
      area: orderPayload.area.trim(),
      ...(orderPayload.deliveryInstructions?.trim()
        ? { deliveryInstructions: orderPayload.deliveryInstructions.trim() }
        : {}),
      items: [...cart],
      subtotal: cartSubtotal,
      deliveryCharge,
      gstAmount,
      discount: discountAmount,
      totalAmount: cartTotal,
      paymentMethod: orderPayload.paymentMethod,
      paymentStatus:
        orderPayload.paymentStatus ||
        (orderPayload.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Pending'),
      ...(orderPayload.transactionId ? { transactionId: orderPayload.transactionId } : {}),
      orderStatus: 'Pending',
      createdAt: new Date(now).toISOString(),
      createdAtTimestamp: now,
      estimatedDeliveryTime: '30-40 mins'
    };

    try {
      await setDoc(doc(db, 'orders', newOrder.id), newOrder);
    } catch (e) {
      handleFirestoreError(e, OperationType.CREATE, `orders/${newOrder.id}`);
    }

    setOrders((prev) => [newOrder, ...prev]);
    clearCart();
    return newOrder;
  };

  const updateOrderStatus = async (orderId: string, status: OrderStatus) => {
    if (user?.role !== 'admin' || !firebaseAuthUser) {
      showToast('Unauthorized: Only the owner can update order statuses.');
      return;
    }
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, orderStatus: status } : o))
    );
    try {
      await updateDoc(doc(db, 'orders', orderId), { orderStatus: status });
      showToast(`Order #${orderId} updated to ${status}`);
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const getUserOrders = () => {
    if (!user || !firebaseAuthUser) return [];
    if (user.role === 'admin') return orders;
    return orders.filter((o) => o.userId === firebaseAuthUser.uid);
  };

  // SUBSCRIPTION METHODS
  const createSubscription = async (payload: {
    planType: SubscriptionPlanType;
    planTitle: string;
    mealSlot: MealSlot;
    dietary: DietaryType;
    totalDays: number;
    pricePerDay: number;
    deliveryAddress: string;
    area: string;
    hostelName: string;
    phone: string;
  }): Promise<Subscription> => {
    if (!firebaseAuthUser?.uid) {
      const authErr = new Error('Please sign in with Google or email to subscribe to a meal plan.');
      showToast(authErr.message);
      throw authErr;
    }

    const today = new Date();
    const end = new Date();
    end.setDate(today.getDate() + payload.totalDays);

    const newSub: Subscription = {
      id: `SUB-TOF-${Math.floor(1000 + Math.random() * 9000)}`,
      userId: firebaseAuthUser.uid,
      customerName: user?.name || firebaseAuthUser.displayName || 'Student Member',
      planType: payload.planType,
      planTitle: payload.planTitle,
      mealSlot: payload.mealSlot,
      dietary: payload.dietary,
      startDate: today.toISOString().split('T')[0],
      endDate: end.toISOString().split('T')[0],
      totalDays: payload.totalDays,
      remainingDays: payload.totalDays,
      pricePerDay: payload.pricePerDay,
      totalAmount: payload.pricePerDay * payload.totalDays,
      status: 'Active',
      pausedDates: [],
      deliveryAddress: payload.deliveryAddress.trim(),
      area: payload.area.trim(),
      hostelName: payload.hostelName.trim(),
      phone: payload.phone.trim(),
      createdAt: today.toISOString()
    };

    try {
      await setDoc(doc(db, 'subscriptions', newSub.id), newSub);
    } catch (e) {
      handleFirestoreError(e, OperationType.CREATE, `subscriptions/${newSub.id}`);
    }

    setSubscriptions((prev) => [newSub, ...prev]);
    showToast(`Subscribed to ${payload.planTitle}! First meal scheduled for tomorrow.`);
    return newSub;
  };

  const toggleSubscriptionPause = async (subId: string) => {
    if (!firebaseAuthUser) return;
    const target = subscriptions.find((s) => s.id === subId);
    const nextStatus: 'Active' | 'Paused' = target?.status === 'Active' ? 'Paused' : 'Active';
    setSubscriptions((prev) =>
      prev.map((s) => (s.id === subId ? { ...s, status: nextStatus } : s))
    );
    try {
      await updateDoc(doc(db, 'subscriptions', subId), { status: nextStatus });
    } catch (e) {
      console.warn('Subscription status update notice:', e);
    }
    showToast(`Subscription ${nextStatus === 'Paused' ? 'paused' : 'resumed'}.`);
  };

  const getUserSubscriptions = () => {
    if (!user || !firebaseAuthUser) return [];
    if (user.role === 'admin') return subscriptions;
    return subscriptions.filter((s) => s.userId === firebaseAuthUser.uid);
  };

  // BIRTHDAY PARTY & CATERING METHODS
  const createCateringBooking = async (payload: {
    clientName: string;
    phone: string;
    email: string;
    packageType: CateringPackageType;
    packageTitle: string;
    guestCount: number;
    eventDate: string;
    eventTime: string;
    eventLocation: string;
    eventType: 'Birthday Party' | 'Hostel College Fest' | 'Farewell / Freshers' | 'Other Celebration';
    selectedStarters: string[];
    selectedMains: string[];
    selectedBreads: string[];
    selectedDesserts: string[];
    specialRequests?: string;
    estimatedBudget: number;
  }): Promise<CateringBooking> => {
    const newBooking: CateringBooking = {
      id: `CAT-${Math.floor(1000 + Math.random() * 9000)}`,
      userId: firebaseAuthUser?.uid || 'guest-catering',
      clientName: payload.clientName,
      phone: payload.phone,
      email: payload.email,
      packageType: payload.packageType,
      packageTitle: payload.packageTitle,
      guestCount: payload.guestCount,
      eventDate: payload.eventDate,
      eventTime: payload.eventTime,
      eventLocation: payload.eventLocation,
      eventType: payload.eventType,
      selectedStarters: payload.selectedStarters,
      selectedMains: payload.selectedMains,
      selectedBreads: payload.selectedBreads,
      selectedDesserts: payload.selectedDesserts,
      ...(payload.specialRequests?.trim() ? { specialRequests: payload.specialRequests.trim() } : {}),
      estimatedBudget: payload.estimatedBudget,
      status: 'Enquiry Received',
      createdAt: new Date().toISOString()
    };

    setCateringBookings((prev) => [newBooking, ...prev]);

    try {
      await setDoc(doc(db, 'partyBookings', newBooking.id), newBooking);
      await setDoc(doc(db, 'cateringBookings', newBooking.id), newBooking);
    } catch (e) {
      console.warn('Catering booking Firestore write notice:', e);
    }

    showToast(`Party catering booking #${newBooking.id} received! Sonakshi will contact you shortly.`);
    return newBooking;
  };

  const updateCateringStatus = async (bookingId: string, status: CateringStatus) => {
    if (user?.role !== 'admin' || !firebaseAuthUser) {
      showToast('Unauthorized: Only the owner can update catering status.');
      return;
    }
    setCateringBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, status } : b))
    );
    try {
      await updateDoc(doc(db, 'partyBookings', bookingId), { status });
      await updateDoc(doc(db, 'cateringBookings', bookingId), { status });
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, `partyBookings/${bookingId}`);
    }
    showToast(`Catering booking #${bookingId} status updated to ${status}`);
  };

  const getUserCateringBookings = () => {
    if (!user || !firebaseAuthUser) return [];
    if (user.role === 'admin') return cateringBookings;
    return cateringBookings.filter((b) => b.userId === firebaseAuthUser.uid);
  };

  // REVIEWS METHODS
  const addFeedback = async (feedback: Omit<ReviewFeedback, 'id' | 'date'>) => {
    const newRev: ReviewFeedback = {
      ...feedback,
      id: `rev-${Date.now()}`,
      userId: firebaseAuthUser?.uid || user?.id,
      date: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    };
    setFeedbacks((prev) => [newRev, ...prev]);

    try {
      await setDoc(doc(db, 'reviews', newRev.id), newRev);
    } catch {}
    showToast('Thank you for your review!');
  };

  const deleteFeedback = async (feedbackId: string) => {
    if (user?.role !== 'admin' || !firebaseAuthUser) {
      showToast('Unauthorized: Only the owner can moderate reviews.');
      return;
    }
    setFeedbacks((prev) => prev.filter((f) => f.id !== feedbackId));
    try {
      await deleteDoc(doc(db, 'reviews', feedbackId));
    } catch (e) {
      handleFirestoreError(e, OperationType.DELETE, `reviews/${feedbackId}`);
    }
    showToast('Review removed.');
  };

  return (
    <AppContext.Provider
      value={{
        user,
        firebaseAuthUser,
        isLoadingAuth,
        isLoggingInGoogle,
        loginWithGoogle,
        loginWithEmail,
        signupWithEmail,
        sendPasswordReset,
        verifyAdminRole,
        logout,
        updateProfile,
        addSavedAddress,
        removeSavedAddress,
        registeredUsers,
        updateCustomerOffer,
        businessSettings,
        updateBusinessSettings,
        menuItems,
        addMenuItem,
        updateMenuItem,
        deleteMenuItem,
        toggleItemAvailability,
        resetMenuToDefault,
        cart,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        cartCount,
        cartSubtotal,
        deliveryCharge,
        gstAmount,
        discountAmount,
        cartTotal,
        coupon,
        applyCoupon,
        removeCoupon,
        orders,
        placeOrder,
        updateOrderStatus,
        getUserOrders,
        subscriptions,
        createSubscription,
        toggleSubscriptionPause,
        getUserSubscriptions,
        cateringBookings,
        createCateringBooking,
        updateCateringStatus,
        getUserCateringBookings,
        feedbacks,
        addFeedback,
        deleteFeedback,
        refreshFirestoreSync,
        toastMessage,
        showToast
      }}
    >
      {children}
      {/* Global Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 bg-stone-900 text-amber-50 px-5 py-3.5 rounded-2xl shadow-2xl border border-amber-600/30 text-sm font-medium animate-bounce">
          <span className="w-2.5 h-2.5 rounded-full bg-orange-500 animate-ping" />
          <span>{toastMessage}</span>
          <button
            onClick={() => setToastMessage(null)}
            className="ml-2 text-stone-400 hover:text-white text-xs font-bold"
          >
            ✕
          </button>
        </div>
      )}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
