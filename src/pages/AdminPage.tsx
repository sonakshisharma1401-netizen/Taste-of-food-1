import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  TrendingUp,
  ShoppingBag,
  Users,
  CalendarCheck,
  Plus,
  Edit2,
  Trash2,
  CheckCircle,
  CheckCircle2,
  XCircle,
  Clock,
  Sparkles,
  Search,
  RotateCcw,
  Star,
  AlertCircle,
  Cake,
  Phone,
  Mail,
  MapPin,
  Lock,
  Upload,
  Image as ImageIcon,
  Camera,
  Loader2,
  RefreshCw,
  Settings,
  BarChart3,
  Tag,
  Receipt,
  Printer,
  X,
  MessageCircle,
  Award,
  IndianRupee,
  Ban,
  ArrowRight,
  LogIn
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  MenuItem,
  OrderStatus,
  MealCategory,
  DietaryType,
  CateringStatus,
  Order,
  UserProfile,
  CouponConfig,
  OWNER_INFO
} from '../types';
import {
  seedFirestoreIfEmpty,
  getFirebaseHealth,
  testSaveOrderAndPartyBooking,
  cleanupTestRecords
} from '../services/firebaseSync';
import {
  validateImageFile,
  uploadFoodImage,
  deleteFoodImage,
  runStorageDishImageVerification
} from '../services/storageService';

interface AdminPageProps {
  onOpenAuth?: () => void;
}

type AdminTabId =
  | 'overview'
  | 'orders'
  | 'menu'
  | 'analytics'
  | 'customers'
  | 'catering'
  | 'subscriptions'
  | 'reviews'
  | 'settings'
  | 'firebase';

const normalizeOrderStatus = (status: OrderStatus): OrderStatus => {
  if (status === 'Placed') return 'Pending';
  if (status === 'Kitchen Preparing') return 'Preparing';
  return status;
};

const getNextOrderStatus = (current: OrderStatus): OrderStatus | null => {
  const norm = normalizeOrderStatus(current);
  switch (norm) {
    case 'Pending':
      return 'Accepted';
    case 'Accepted':
      return 'Preparing';
    case 'Preparing':
      return 'Out for Delivery';
    case 'Out for Delivery':
      return 'Delivered';
    default:
      return null;
  }
};

const parseOrderDate = (order: Order): Date | null => {
  if (order.createdAtTimestamp && Number.isFinite(order.createdAtTimestamp)) {
    return new Date(order.createdAtTimestamp);
  }
  if (order.createdAt) {
    const d = new Date(order.createdAt);
    if (!isNaN(d.getTime())) return d;
  }
  return null;
};

const isSameLocalDay = (d1: Date, d2: Date) =>
  d1.getFullYear() === d2.getFullYear() &&
  d1.getMonth() === d2.getMonth() &&
  d1.getDate() === d2.getDate();

export const AdminPage: React.FC<AdminPageProps> = ({ onOpenAuth }) => {
  const {
    user,
    firebaseAuthUser,
    isLoadingAuth,
    logout,
    orders,
    subscriptions,
    cateringBookings,
    menuItems,
    feedbacks,
    registeredUsers,
    businessSettings,
    updateBusinessSettings,
    updateCustomerOffer,
    addMenuItem,
    updateMenuItem,
    deleteMenuItem,
    toggleItemAvailability,
    updateOrderStatus,
    updateCateringStatus,
    resetMenuToDefault,
    deleteFeedback,
    refreshFirestoreSync,
    showToast
  } = useApp();

  const [adminTab, setAdminTab] = useState<AdminTabId>('overview');
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Order filters & detail modal
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('All');
  const [orderSearch, setOrderSearch] = useState('');
  const [selectedOrderInvoice, setSelectedOrderInvoice] = useState<Order | null>(null);

  // Menu filters
  const [menuSearch, setMenuSearch] = useState('');
  const [menuCategoryFilter, setMenuCategoryFilter] = useState<string>('All');
  const [menuDietFilter, setMenuDietFilter] = useState<'all' | 'veg' | 'non-veg' | 'special'>('all');

  // Catering filters
  const [cateringStatusFilter, setCateringStatusFilter] = useState<string>('All');

  // Analytics timeframe
  const [analyticsPeriod, setAnalyticsPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');

  // Customer management states
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomerHistory, setSelectedCustomerHistory] = useState<UserProfile | null>(null);
  const [editingCustomerOffer, setEditingCustomerOffer] = useState<UserProfile | null>(null);
  const [offerDiscountPercent, setOfferDiscountPercent] = useState<number>(0);
  const [offerReferralCredits, setOfferReferralCredits] = useState<number>(0);
  const [offerNote, setOfferNote] = useState<string>('');

  // Business settings form state
  const [settingsForm, setSettingsForm] = useState(businessSettings);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [newAreaInput, setNewAreaInput] = useState('');
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponPercent, setNewCouponPercent] = useState<number>(15);
  const [newCouponMax, setNewCouponMax] = useState<number>(50);
  const [newCouponMin, setNewCouponMin] = useState<number>(149);
  const [newCouponDesc, setNewCouponDesc] = useState('');

  React.useEffect(() => {
    setSettingsForm(businessSettings);
  }, [businessSettings]);

  // Item Modal state (Add / Edit)
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [itemName, setItemName] = useState('');
  const [itemHindiName, setItemHindiName] = useState('');
  const [itemDescription, setItemDescription] = useState('');
  const [itemPrice, setItemPrice] = useState<number>(99);
  const [itemOriginalPrice, setItemOriginalPrice] = useState<number>(130);
  const [itemCategory, setItemCategory] = useState<MealCategory>('Thali');
  const [itemDietary, setItemDietary] = useState<DietaryType>('veg');
  const [itemImage, setItemImage] = useState('');
  const [itemPortionSize, setItemPortionSize] = useState('Standard Full Meal');
  const [itemCalories, setItemCalories] = useState<number>(550);
  const [itemInclusions, setItemInclusions] = useState('4 Phulkas, Dal, Sabzi, Rice');
  const [itemSpice, setItemSpice] = useState<'Mild' | 'Medium' | 'Spicy'>('Medium');
  const [itemIsPopular, setItemIsPopular] = useState(false);
  const [itemIsSpecialOffer, setItemIsSpecialOffer] = useState(false);
  const [itemIsAvailable, setItemIsAvailable] = useState(true);

  // Firebase Storage Image Upload States
  const [imagePreviewUrl, setImagePreviewUrl] = useState('');
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Firebase Health & Diagnostics State
  const [firebaseStatus, setFirebaseStatus] = useState<any>(null);
  const [isSyncingFirebase, setIsSyncingFirebase] = useState(false);
  const [testRunResults, setTestRunResults] = useState<{
    success: boolean;
    orderId: string;
    bookingId: string;
    details: string[];
  } | null>(null);
  const [isRunningTestWrite, setIsRunningTestWrite] = useState(false);
  const [storageTestResults, setStorageTestResults] = useState<{
    success: boolean;
    downloadUrl?: string;
    storagePath?: string;
    firestoreSaved: boolean;
    unauthorizedBlocked: boolean;
    logs: string[];
  } | null>(null);
  const [isRunningStorageTest, setIsRunningStorageTest] = useState(false);

  React.useEffect(() => {
    if (adminTab === 'firebase' && firebaseAuthUser && user?.role === 'admin') {
      getFirebaseHealth().then((h) => setFirebaseStatus(h));
    }
  }, [adminTab, firebaseAuthUser, user?.role]);

  // REAL FIRESTORE METRICS (Zero hardcoded numbers)
  const metrics = useMemo(() => {
    const now = new Date();
    const nonCancelledOrders = orders.filter((o) => o.orderStatus !== 'Cancelled');
    const ordersRevenue = nonCancelledOrders.reduce((s, o) => s + (o.totalAmount || 0), 0);

    const todayOrders = orders.filter((o) => {
      const d = parseOrderDate(o);
      return d ? isSameLocalDay(d, now) : false;
    });
    const todaySales = todayOrders
      .filter((o) => o.orderStatus !== 'Cancelled')
      .reduce((s, o) => s + (o.totalAmount || 0), 0);

    const pendingOrdersCount = orders.filter((o) => {
      const st = normalizeOrderStatus(o.orderStatus);
      return st === 'Pending' || st === 'Accepted' || st === 'Preparing' || st === 'Out for Delivery';
    }).length;
    const completedOrdersCount = orders.filter((o) => o.orderStatus === 'Delivered').length;
    const cancelledOrdersCount = orders.filter((o) => o.orderStatus === 'Cancelled').length;

    const codRevenue = nonCancelledOrders
      .filter((o) => o.paymentMethod === 'cod' || o.paymentStatus === 'Cash on Delivery')
      .reduce((s, o) => s + (o.totalAmount || 0), 0);
    const onlineRevenue = nonCancelledOrders
      .filter((o) => o.paymentMethod !== 'cod' && o.paymentStatus !== 'Cash on Delivery')
      .reduce((s, o) => s + (o.totalAmount || 0), 0);

    const subscriptionRevenue = subscriptions.reduce((s, sub) => s + (sub.totalAmount || 0), 0);
    const activeSubscriptionsCount = subscriptions.filter((s) => s.status === 'Active').length;
    const pausedSubscriptionsCount = subscriptions.filter((s) => s.status === 'Paused').length;

    const cateringRevenue = cateringBookings
      .filter((b) => b.status === 'Confirmed' || b.status === 'Completed')
      .reduce((s, b) => s + (b.estimatedBudget || 0), 0);

    const totalRevenue = ordersRevenue + subscriptionRevenue + cateringRevenue;

    const customerAccounts = registeredUsers.filter((u) => u.role !== 'admin');
    const totalRegisteredCustomers = customerAccounts.length;

    const aov =
      nonCancelledOrders.length > 0 ? Math.round(ordersRevenue / nonCancelledOrders.length) : 0;

    return {
      totalRevenue,
      ordersRevenue,
      todaySales,
      todayOrdersCount: todayOrders.length,
      totalOrdersCount: orders.length,
      pendingOrdersCount,
      completedOrdersCount,
      cancelledOrdersCount,
      codRevenue,
      onlineRevenue,
      subscriptionRevenue,
      activeSubscriptionsCount,
      pausedSubscriptionsCount,
      cateringRevenue,
      totalRegisteredCustomers,
      aov
    };
  }, [orders, subscriptions, cateringBookings, registeredUsers]);

  // Real Best-Selling Food Items computed from Firestore orders
  const bestSellingItems = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; category: string; image: string; qty: number; revenue: number }
    >();
    orders
      .filter((o) => o.orderStatus !== 'Cancelled')
      .forEach((o) => {
        (o.items || []).forEach((ci) => {
          const id = ci.item?.id || ci.item?.name || 'unknown';
          const existing = map.get(id) || {
            id,
            name: ci.item?.name || 'Dish',
            category: ci.item?.category || 'Meal',
            image: ci.item?.image || '',
            qty: 0,
            revenue: 0
          };
          existing.qty += ci.quantity || 1;
          existing.revenue += (ci.item?.price || 0) * (ci.quantity || 1);
          map.set(id, existing);
        });
      });
    return Array.from(map.values()).sort((a, b) => b.qty - a.qty);
  }, [orders]);

  // Real Area Demand Breakdown computed from Firestore orders
  const areaLeaderboard = useMemo(() => {
    const map = new Map<string, { area: string; ordersCount: number; revenue: number }>();
    orders
      .filter((o) => o.orderStatus !== 'Cancelled')
      .forEach((o) => {
        const key = o.area || 'Dehradun';
        const prev = map.get(key) || { area: key, ordersCount: 0, revenue: 0 };
        prev.ordersCount += 1;
        prev.revenue += o.totalAmount || 0;
        map.set(key, prev);
      });
    return Array.from(map.values()).sort((a, b) => b.ordersCount - a.ordersCount);
  }, [orders]);

  // Real Daily / Weekly / Monthly Revenue Series
  const revenueSeries = useMemo(() => {
    const now = new Date();
    const validOrders = orders.filter((o) => o.orderStatus !== 'Cancelled');

    if (analyticsPeriod === 'daily') {
      const buckets: { label: string; amount: number; count: number }[] = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(now.getDate() - i);
        const dayOrders = validOrders.filter((o) => {
          const od = parseOrderDate(o);
          return od ? isSameLocalDay(od, d) : false;
        });
        const amount = dayOrders.reduce((s, o) => s + (o.totalAmount || 0), 0);
        buckets.push({
          label: d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' }),
          amount,
          count: dayOrders.length
        });
      }
      return buckets;
    }

    if (analyticsPeriod === 'weekly') {
      const buckets: { label: string; amount: number; count: number }[] = [];
      for (let w = 3; w >= 0; w--) {
        const end = new Date(now);
        end.setHours(23, 59, 59, 999);
        end.setDate(now.getDate() - w * 7);
        const start = new Date(end);
        start.setHours(0, 0, 0, 0);
        start.setDate(end.getDate() - 6);

        const weekOrders = validOrders.filter((o) => {
          const od = parseOrderDate(o);
          return od ? od >= start && od <= end : false;
        });
        const amount = weekOrders.reduce((s, o) => s + (o.totalAmount || 0), 0);
        buckets.push({
          label: w === 0 ? 'This Week' : `${start.getDate()}/${start.getMonth() + 1}-${end.getDate()}/${end.getMonth() + 1}`,
          amount,
          count: weekOrders.length
        });
      }
      return buckets;
    }

    // Monthly (Last 6 months)
    const buckets: { label: string; amount: number; count: number }[] = [];
    for (let m = 5; m >= 0; m--) {
      const d = new Date(now.getFullYear(), now.getMonth() - m, 1);
      const targetYear = d.getFullYear();
      const targetMonth = d.getMonth();

      const monthOrders = validOrders.filter((o) => {
        const od = parseOrderDate(o);
        return od ? od.getFullYear() === targetYear && od.getMonth() === targetMonth : false;
      });
      const monthSubs = subscriptions.filter((sub) => {
        const sd = sub.createdAt ? new Date(sub.createdAt) : sub.startDate ? new Date(sub.startDate) : null;
        return sd && !isNaN(sd.getTime())
          ? sd.getFullYear() === targetYear && sd.getMonth() === targetMonth
          : false;
      });

      const amount =
        monthOrders.reduce((s, o) => s + (o.totalAmount || 0), 0) +
        monthSubs.reduce((s, sub) => s + (sub.totalAmount || 0), 0);

      buckets.push({
        label: d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }),
        amount,
        count: monthOrders.length + monthSubs.length
      });
    }
    return buckets;
  }, [orders, subscriptions, analyticsPeriod]);

  const maxChartAmount = Math.max(1, ...revenueSeries.map((b) => b.amount));

  // STRICT AUTH & OWNER ACCESS GUARD
  if (isLoadingAuth) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center space-y-4">
        <Loader2 className="w-10 h-10 text-orange-600 animate-spin mx-auto" />
        <p className="text-sm font-bold text-stone-700">
          Verifying Owner Authentication with Firebase...
        </p>
      </div>
    );
  }

  const isVerifiedOwner = Boolean(firebaseAuthUser && user?.role === 'admin');

  if (!isVerifiedOwner) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-6">
        <div className="w-20 h-20 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center mx-auto shadow-inner">
          <Lock className="w-10 h-10" />
        </div>
        <div className="space-y-2">
          <span className="text-[11px] font-black uppercase tracking-widest bg-stone-900 text-amber-400 px-3 py-1 rounded-full">
            Zero-Trust Owner Protection
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-stone-900 pt-2">
            Owner Dashboard Restricted
          </h2>
          <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
            This management portal is strictly reserved for business owner{' '}
            <strong>{businessSettings.ownerName}</strong> ({OWNER_INFO.email}).
            Customers cannot access store analytics, revenue, orders, or kitchen controls.
          </p>
        </div>

        {firebaseAuthUser && user?.role !== 'admin' ? (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-900 space-y-3">
            <p className="font-bold">
              Currently signed in as Customer: <span className="underline">{firebaseAuthUser.email}</span>
            </p>
            <p className="text-[11px] text-rose-700">
              Your account does not have Owner privileges. Sign out and log in using the verified owner account if you are {businessSettings.ownerName}.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-1">
              <button
                onClick={logout}
                className="px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs"
              >
                Sign Out Customer Account
              </button>
              <Link
                to="/dashboard"
                className="px-5 py-2.5 rounded-xl bg-white border border-stone-300 text-stone-800 font-bold text-xs"
              >
                Go to Student Dashboard
              </Link>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-3">
            {onOpenAuth && (
              <button
                onClick={onOpenAuth}
                className="px-6 py-3 rounded-2xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs shadow-md transition-all flex items-center gap-2"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign In as Owner (Firebase Auth)</span>
              </button>
            )}
            <Link
              to="/"
              className="px-5 py-3 rounded-2xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-xs"
            >
              Return Home
            </Link>
          </div>
        )}
      </div>
    );
  }

  // Image Upload Handlers
  const handleImageFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = validateImageFile(file);
    if (!validation.valid) {
      setUploadError(validation.error || 'Invalid file');
      showToast(validation.error || 'Invalid image file');
      return;
    }

    setUploadError(null);
    const localUrl = URL.createObjectURL(file);
    setImagePreviewUrl(localUrl);
    setIsUploadingImage(true);
    setUploadProgress(0);

    try {
      const res = await uploadFoodImage(file, {
        folder: 'food-images',
        customName: itemName || 'dish_photo',
        onProgress: (pct) => setUploadProgress(pct)
      });
      setItemImage(res.downloadUrl);
      setImagePreviewUrl(res.downloadUrl);
      setIsUploadingImage(false);
      setUploadProgress(null);
      showToast('Dish photo uploaded to Firebase Storage!');
    } catch (err: any) {
      console.error('Storage upload failed:', err);
      setUploadError(err.message || 'Upload failed');
      setIsUploadingImage(false);
      setUploadProgress(null);
      showToast(err.message || 'Image upload failed');
    }
  };

  const handleRemoveDishPhoto = async () => {
    if (itemImage && itemImage.includes('firebasestorage')) {
      await deleteFoodImage(itemImage);
    }
    setItemImage('');
    setImagePreviewUrl('');
    setUploadError(null);
    showToast('Dish photo removed.');
  };

  const openAddItemModal = () => {
    setEditingItem(null);
    setItemName('');
    setItemHindiName('');
    setItemDescription('');
    setItemPrice(99);
    setItemOriginalPrice(130);
    setItemCategory('Thali');
    setItemDietary('veg');
    const defaultImg = 'https://images.unsplash.com/photo-1613292443284-8d10ef9383fe?auto=format&fit=crop&w=800&q=80';
    setItemImage(defaultImg);
    setImagePreviewUrl(defaultImg);
    setItemPortionSize('Standard Full Meal');
    setItemCalories(520);
    setItemInclusions('4 Phulkas, Dal Tadka, Sabzi, Rice, Salad');
    setItemSpice('Medium');
    setItemIsPopular(false);
    setItemIsSpecialOffer(false);
    setItemIsAvailable(true);
    setUploadError(null);
    setUploadProgress(null);
    setIsUploadingImage(false);
    setItemModalOpen(true);
  };

  const openEditItemModal = (item: MenuItem) => {
    setEditingItem(item);
    setItemName(item.name);
    setItemHindiName(item.hindiName || '');
    setItemDescription(item.description);
    setItemPrice(item.price);
    setItemOriginalPrice(item.originalPrice || item.price + 30);
    setItemCategory(item.category);
    setItemDietary(item.dietary);
    setItemImage(item.image);
    setImagePreviewUrl(item.image);
    setItemPortionSize(item.portionSize);
    setItemCalories(item.calories || 500);
    setItemInclusions(item.includedItems.join(', '));
    setItemSpice(item.spiceLevel);
    setItemIsPopular(!!item.isPopular);
    setItemIsSpecialOffer(!!item.isSpecialStudentOffer);
    setItemIsAvailable(item.isAvailable);
    setUploadError(null);
    setUploadProgress(null);
    setIsUploadingImage(false);
    setItemModalOpen(true);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const inclusionsArr = itemInclusions.split(',').map((s) => s.trim()).filter(Boolean);

    if (editingItem) {
      await updateMenuItem(editingItem.id, {
        name: itemName,
        hindiName: itemHindiName,
        description: itemDescription,
        price: Number(itemPrice),
        originalPrice: Number(itemOriginalPrice),
        category: itemCategory,
        dietary: itemDietary,
        image: itemImage,
        isAvailable: itemIsAvailable,
        portionSize: itemPortionSize,
        calories: Number(itemCalories),
        includedItems: inclusionsArr,
        spiceLevel: itemSpice,
        isPopular: itemIsPopular,
        isSpecialStudentOffer: itemIsSpecialOffer
      });
    } else {
      await addMenuItem({
        name: itemName,
        hindiName: itemHindiName,
        description: itemDescription,
        price: Number(itemPrice),
        originalPrice: Number(itemOriginalPrice),
        category: itemCategory,
        dietary: itemDietary,
        image: itemImage,
        isAvailable: itemIsAvailable,
        portionSize: itemPortionSize,
        calories: Number(itemCalories),
        includedItems: inclusionsArr,
        spiceLevel: itemSpice,
        isPopular: itemIsPopular,
        isSpecialStudentOffer: itemIsSpecialOffer
      });
    }
    setItemModalOpen(false);
  };

  // Filtered Orders
  const filteredOrders = orders.filter((o) => {
    const normStatus = normalizeOrderStatus(o.orderStatus);
    const matchesStatus = orderStatusFilter === 'All' || normStatus === orderStatusFilter || o.orderStatus === orderStatusFilter;
    const q = orderSearch.toLowerCase().trim();
    const matchesSearch =
      !q ||
      o.id.toLowerCase().includes(q) ||
      o.customerName.toLowerCase().includes(q) ||
      o.phone.includes(q) ||
      o.hostelName.toLowerCase().includes(q) ||
      o.address.toLowerCase().includes(q) ||
      o.area.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  // Filtered Menu Items
  const filteredMenuItems = menuItems.filter((m) => {
    const q = menuSearch.toLowerCase().trim();
    const matchesSearch =
      !q ||
      m.name.toLowerCase().includes(q) ||
      m.description.toLowerCase().includes(q) ||
      m.category.toLowerCase().includes(q);
    const matchesCat = menuCategoryFilter === 'All' || m.category === menuCategoryFilter;
    const matchesDiet =
      menuDietFilter === 'all' ||
      (menuDietFilter === 'veg' && m.dietary === 'veg') ||
      (menuDietFilter === 'non-veg' && m.dietary === 'non-veg') ||
      (menuDietFilter === 'special' && m.isSpecialStudentOffer);
    return matchesSearch && matchesCat && matchesDiet;
  });

  // Filtered Customers
  const filteredCustomers = registeredUsers.filter((c) => {
    const q = customerSearch.toLowerCase().trim();
    return (
      !q ||
      (c.name || '').toLowerCase().includes(q) ||
      (c.email || '').toLowerCase().includes(q) ||
      (c.phone || '').includes(q) ||
      (c.collegeOrHostel || '').toLowerCase().includes(q) ||
      (c.area || '').toLowerCase().includes(q)
    );
  });

  // Filtered Catering
  const filteredCatering = cateringBookings.filter(
    (b) => cateringStatusFilter === 'All' || b.status === cateringStatusFilter
  );

  // Settings Helpers
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingSettings(true);
    await updateBusinessSettings(settingsForm);
    setIsSavingSettings(false);
  };

  const handleAddDeliveryArea = () => {
    const trimmed = newAreaInput.trim();
    if (!trimmed) return;
    if (settingsForm.deliveryAreas.includes(trimmed)) {
      showToast('Delivery area already exists.');
      return;
    }
    setSettingsForm({
      ...settingsForm,
      deliveryAreas: [...settingsForm.deliveryAreas, trimmed]
    });
    setNewAreaInput('');
  };

  const handleRemoveDeliveryArea = (areaName: string) => {
    setSettingsForm({
      ...settingsForm,
      deliveryAreas: settingsForm.deliveryAreas.filter((a) => a !== areaName)
    });
  };

  const handleAddCoupon = () => {
    const code = newCouponCode.trim().toUpperCase();
    if (!code) {
      showToast('Enter a valid coupon code.');
      return;
    }
    if (settingsForm.coupons.some((c) => c.code.toUpperCase() === code)) {
      showToast(`Coupon ${code} already exists.`);
      return;
    }
    const newC: CouponConfig = {
      code,
      discountPercent: Number(newCouponPercent) || 10,
      maxDiscount: Number(newCouponMax) || 50,
      minOrder: Number(newCouponMin) || 99,
      isActive: true,
      description: newCouponDesc.trim() || `${newCouponPercent}% off up to ₹${newCouponMax}`
    };
    setSettingsForm({
      ...settingsForm,
      coupons: [newC, ...settingsForm.coupons]
    });
    setNewCouponCode('');
    setNewCouponDesc('');
    showToast(`Added coupon ${code}. Remember to click "Save Business Settings"!`);
  };

  const handleToggleCoupon = (code: string) => {
    setSettingsForm({
      ...settingsForm,
      coupons: settingsForm.coupons.map((c) =>
        c.code === code ? { ...c, isActive: !c.isActive } : c
      )
    });
  };

  const handleDeleteCoupon = (code: string) => {
    setSettingsForm({
      ...settingsForm,
      coupons: settingsForm.coupons.filter((c) => c.code !== code)
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      {/* Owner Header Banner */}
      <div className="bg-gradient-to-r from-emerald-950 via-stone-900 to-stone-900 text-white rounded-3xl p-6 sm:p-8 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-start sm:items-center gap-4">
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-emerald-600 flex items-center justify-center text-white shadow-lg shrink-0">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-500 text-white px-2.5 py-0.5 rounded-full">
                Verified Owner Portal
              </span>
              <span className="text-xs text-emerald-300 font-semibold">
                Owner: {businessSettings.ownerName}
              </span>
              <span className="text-[10px] text-stone-400 font-mono">
                {firebaseAuthUser?.email}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black mt-1">
              {businessSettings.restaurantName} — Owner Dashboard
            </h1>
            <p className="text-xs text-stone-300 mt-0.5">
              Real-time Firestore orders, revenue analytics, food catalog, customer offers & business settings.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={async () => {
              setIsRefreshing(true);
              await refreshFirestoreSync();
              setIsRefreshing(false);
            }}
            className="px-4 py-2.5 rounded-2xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold border border-stone-700 flex items-center gap-1.5 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Sync Live</span>
          </button>
          <button
            onClick={() => setAdminTab('settings')}
            className="px-4 py-2.5 rounded-2xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold border border-stone-700 flex items-center gap-1.5 transition-colors"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Settings</span>
          </button>
          <button
            onClick={openAddItemModal}
            className="px-5 py-2.5 rounded-2xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold shadow-md flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Add Food Item</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-stone-200 overflow-x-auto no-scrollbar gap-1 sm:gap-4">
        {[
          { id: 'overview', label: 'Overview', icon: TrendingUp },
          { id: 'orders', label: `Orders (${orders.length})`, icon: ShoppingBag },
          { id: 'menu', label: `Food & Menu (${menuItems.length})`, icon: ImageIcon },
          { id: 'analytics', label: 'Revenue & Analytics', icon: BarChart3 },
          { id: 'customers', label: `Customers (${metrics.totalRegisteredCustomers})`, icon: Users },
          { id: 'catering', label: `Catering (${cateringBookings.length})`, icon: Cake },
          { id: 'subscriptions', label: `Tiffins (${subscriptions.length})`, icon: CalendarCheck },
          { id: 'reviews', label: `Reviews (${feedbacks.length})`, icon: Star },
          { id: 'settings', label: 'Business Settings', icon: Settings },
          { id: 'firebase', label: 'Cloud & Domain', icon: ShieldCheck }
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setAdminTab(tab.id as AdminTabId)}
              className={`pb-3.5 px-2.5 text-xs sm:text-sm font-bold border-b-2 whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                adminTab === tab.id
                  ? 'border-emerald-600 text-emerald-800'
                  : 'border-transparent text-stone-600 hover:text-stone-900'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* =======================================================
          TAB A: OWNER OVERVIEW (8 REAL FIRESTORE KPI CARDS)
         ======================================================= */}
      {adminTab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {/* 1. Total Revenue */}
            <div className="bg-white p-5 sm:p-6 rounded-3xl border border-stone-200/80 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-stone-500 uppercase">Total Revenue</span>
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center">
                  <IndianRupee className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl sm:text-3xl font-black text-stone-900">
                ₹{metrics.totalRevenue.toLocaleString('en-IN')}
              </p>
              <p className="text-[11px] text-stone-500">
                Orders ₹{metrics.ordersRevenue.toLocaleString('en-IN')} • Tiffins ₹{metrics.subscriptionRevenue.toLocaleString('en-IN')}
              </p>
            </div>

            {/* 2. Today's Sales */}
            <div className="bg-white p-5 sm:p-6 rounded-3xl border border-stone-200/80 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-stone-500 uppercase">Today's Sales</span>
                <div className="w-9 h-9 rounded-xl bg-orange-100 text-orange-800 flex items-center justify-center">
                  <TrendingUp className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl sm:text-3xl font-black text-orange-600">
                ₹{metrics.todaySales.toLocaleString('en-IN')}
              </p>
              <p className="text-[11px] text-stone-500">
                {metrics.todayOrdersCount} order{metrics.todayOrdersCount === 1 ? '' : 's'} placed today
              </p>
            </div>

            {/* 3. Total Orders */}
            <div className="bg-white p-5 sm:p-6 rounded-3xl border border-stone-200/80 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-stone-500 uppercase">Total Orders</span>
                <div className="w-9 h-9 rounded-xl bg-stone-100 text-stone-800 flex items-center justify-center">
                  <ShoppingBag className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl sm:text-3xl font-black text-stone-900">{metrics.totalOrdersCount}</p>
              <p className="text-[11px] text-stone-500">Avg Order Value: ₹{metrics.aov}</p>
            </div>

            {/* 4. Pending / Active Orders */}
            <div
              onClick={() => {
                setOrderStatusFilter('Pending');
                setAdminTab('orders');
              }}
              className="cursor-pointer bg-amber-50/70 hover:bg-amber-50 p-5 sm:p-6 rounded-3xl border border-amber-200 shadow-xs space-y-2 transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-amber-900 uppercase">Pending & Live</span>
                <div className="w-9 h-9 rounded-xl bg-amber-200 text-amber-900 flex items-center justify-center">
                  <Clock className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl sm:text-3xl font-black text-amber-950">{metrics.pendingOrdersCount}</p>
              <p className="text-[11px] text-amber-800 font-semibold">Tap to manage active queue →</p>
            </div>

            {/* 5. Completed Orders */}
            <div className="bg-white p-5 sm:p-6 rounded-3xl border border-stone-200/80 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-stone-500 uppercase">Completed Orders</span>
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl sm:text-3xl font-black text-emerald-700">{metrics.completedOrdersCount}</p>
              <p className="text-[11px] text-stone-500">
                {metrics.totalOrdersCount > 0
                  ? `${Math.round((metrics.completedOrdersCount / metrics.totalOrdersCount) * 100)}% delivery rate`
                  : 'Delivered to students'}
              </p>
            </div>

            {/* 6. Cancelled Orders */}
            <div className="bg-white p-5 sm:p-6 rounded-3xl border border-stone-200/80 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-stone-500 uppercase">Cancelled Orders</span>
                <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center">
                  <Ban className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl sm:text-3xl font-black text-rose-700">{metrics.cancelledOrdersCount}</p>
              <p className="text-[11px] text-stone-500">Excluded from revenue totals</p>
            </div>

            {/* 7. Total Registered Customers */}
            <div
              onClick={() => setAdminTab('customers')}
              className="cursor-pointer bg-white hover:border-orange-300 p-5 sm:p-6 rounded-3xl border border-stone-200/80 shadow-xs space-y-2 transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-stone-500 uppercase">Customers</span>
                <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-800 flex items-center justify-center">
                  <Users className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl sm:text-3xl font-black text-stone-900">
                {metrics.totalRegisteredCustomers}
              </p>
              <p className="text-[11px] text-blue-700 font-semibold">Registered in Firestore /users →</p>
            </div>

            {/* 8. Active Meal Subscriptions */}
            <div
              onClick={() => setAdminTab('subscriptions')}
              className="cursor-pointer bg-white hover:border-orange-300 p-5 sm:p-6 rounded-3xl border border-stone-200/80 shadow-xs space-y-2 transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-stone-500 uppercase">Active Tiffins</span>
                <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-800 flex items-center justify-center">
                  <CalendarCheck className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl sm:text-3xl font-black text-stone-900">
                {metrics.activeSubscriptionsCount}
              </p>
              <p className="text-[11px] text-stone-500">
                {metrics.pausedSubscriptionsCount} paused • {cateringBookings.length} party enquiries
              </p>
            </div>
          </div>

          {/* Live Action Queue & Best Sellers Preview */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white p-6 rounded-3xl border border-stone-200/80 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                <div>
                  <h3 className="text-lg font-black text-stone-900">Live Kitchen Order Queue</h3>
                  <p className="text-xs text-stone-500">
                    Newest customer orders from Cloud Firestore requiring attention.
                  </p>
                </div>
                <button
                  onClick={() => {
                    setOrderStatusFilter('All');
                    setAdminTab('orders');
                  }}
                  className="text-xs font-bold text-orange-600 hover:underline"
                >
                  View All Orders →
                </button>
              </div>

              {orders.length === 0 ? (
                <div className="py-10 text-center space-y-2 text-xs text-stone-500">
                  <ShoppingBag className="w-10 h-10 text-stone-300 mx-auto" />
                  <p className="font-bold text-stone-700">No live orders in Firestore yet.</p>
                  <p>Orders placed by customers at checkout appear here instantly.</p>
                </div>
              ) : (
                <div className="divide-y divide-stone-100">
                  {orders.slice(0, 5).map((o) => {
                    const nextSt = getNextOrderStatus(o.orderStatus);
                    const norm = normalizeOrderStatus(o.orderStatus);
                    return (
                      <div key={o.id} className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-black text-xs text-stone-900">#{o.id}</span>
                            <span className="text-xs font-bold text-stone-700">{o.customerName}</span>
                            <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
                              {norm}
                            </span>
                          </div>
                          <p className="text-[11px] text-stone-500 truncate">
                            {o.hostelName} • {o.area} • ₹{o.totalAmount}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {nextSt && (
                            <button
                              onClick={() => updateOrderStatus(o.id, nextSt)}
                              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] flex items-center gap-1"
                            >
                              <span>Mark {nextSt}</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                          <button
                            onClick={() => setSelectedOrderInvoice(o)}
                            className="px-2.5 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-[11px] font-bold"
                          >
                            Bill
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Best Sellers & Quick Settings Summary */}
            <div className="lg:col-span-5 bg-white p-6 rounded-3xl border border-stone-200/80 shadow-xs space-y-5">
              <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                <h3 className="text-lg font-black text-stone-900">Top Selling Dishes</h3>
                <button
                  onClick={() => setAdminTab('analytics')}
                  className="text-xs font-bold text-emerald-700 hover:underline"
                >
                  Full Report →
                </button>
              </div>

              {bestSellingItems.length === 0 ? (
                <p className="text-xs text-stone-500 py-6 text-center">
                  Best-selling dishes rank automatically as customer orders arrive.
                </p>
              ) : (
                <div className="space-y-3">
                  {bestSellingItems.slice(0, 4).map((dish, idx) => (
                    <div key={dish.id} className="flex items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-6 h-6 rounded-lg bg-orange-100 text-orange-800 font-black flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="font-bold text-stone-900 truncate">{dish.name}</p>
                          <p className="text-[10px] text-stone-500">{dish.qty} portions sold</p>
                        </div>
                      </div>
                      <span className="font-black text-stone-900 shrink-0">
                        ₹{dish.revenue.toLocaleString('en-IN')}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-4 border-t border-stone-100 grid grid-cols-2 gap-2 text-[11px]">
                <div className="p-3 bg-stone-50 rounded-2xl">
                  <span className="text-stone-500 block">Online UPI</span>
                  <span className="font-black text-emerald-700 text-sm">
                    ₹{metrics.onlineRevenue.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="p-3 bg-stone-50 rounded-2xl">
                  <span className="text-stone-500 block">Cash on Delivery</span>
                  <span className="font-black text-stone-900 text-sm">
                    ₹{metrics.codRevenue.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =======================================================
          TAB B: ORDER MANAGEMENT
         ======================================================= */}
      {adminTab === 'orders' && (
        <div className="bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-xs space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-stone-100 pb-4">
            <div className="relative w-full lg:w-80">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
              <input
                type="text"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Search order ID, name, phone, hostel..."
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-stone-200 text-xs outline-hidden focus:border-emerald-600"
              />
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {['All', 'Pending', 'Accepted', 'Preparing', 'Out for Delivery', 'Delivered', 'Cancelled'].map((st) => {
                const count =
                  st === 'All'
                    ? orders.length
                    : orders.filter((o) => normalizeOrderStatus(o.orderStatus) === st).length;
                return (
                  <button
                    key={st}
                    onClick={() => setOrderStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                      orderStatusFilter === st
                        ? 'bg-stone-900 text-white'
                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                    }`}
                  >
                    {st} ({count})
                  </button>
                );
              })}
            </div>
          </div>

          <div className="divide-y divide-stone-100">
            {filteredOrders.length === 0 ? (
              <p className="text-center py-10 text-stone-400 text-xs">
                No customer orders match the selected filter.
              </p>
            ) : (
              filteredOrders.map((o) => {
                const normStatus = normalizeOrderStatus(o.orderStatus);
                const nextStep = getNextOrderStatus(o.orderStatus);
                const formattedDate = parseOrderDate(o)?.toLocaleString('en-IN', {
                  dateStyle: 'medium',
                  timeStyle: 'short'
                }) || o.createdAt;

                return (
                  <div
                    key={o.id}
                    className="py-5 first:pt-0 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-black text-sm text-stone-900">#{o.id}</span>
                        <span className="text-xs font-bold text-stone-800">{o.customerName}</span>
                        <a
                          href={`tel:+91${o.phone.replace(/\D/g, '')}`}
                          className="text-xs font-semibold text-orange-700 hover:underline flex items-center gap-1"
                        >
                          <Phone className="w-3 h-3" />
                          {o.phone}
                        </a>
                        <a
                          href={`https://wa.me/91${o.phone.replace(/\D/g, '')}?text=Hi%20${encodeURIComponent(o.customerName)},%20update%20from%20Taste%20of%20Food%20for%20Order%20%23${o.id}%20(${normStatus})`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-full hover:bg-emerald-100"
                        >
                          WhatsApp
                        </a>
                        <span className="text-[10px] text-stone-400">{formattedDate}</span>
                      </div>

                      <div className="text-xs text-stone-700 flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-orange-600 shrink-0 mt-0.5" />
                        <span>
                          <strong>Hostel/PG:</strong> {o.hostelName} • <strong>Address:</strong> {o.address} •{' '}
                          <strong>Area:</strong> {o.area}
                        </span>
                      </div>

                      <p className="text-[11px] text-stone-600">
                        <strong>Items:</strong>{' '}
                        {o.items.map((ci) => `${ci.quantity}x ${ci.item.name} (₹${ci.item.price * ci.quantity})`).join(', ')}
                      </p>

                      {o.deliveryInstructions && (
                        <p className="text-[11px] text-orange-700 italic">
                          Room / Gate Note: "{o.deliveryInstructions}"
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 shrink-0">
                      <div className="text-left lg:text-right">
                        <p className="text-base font-black text-stone-900">₹{o.totalAmount}</p>
                        <p className="text-[10px] font-semibold text-stone-500">
                          {o.paymentStatus}
                          {o.transactionId ? ` • ${o.transactionId}` : ''}
                        </p>
                      </div>

                      <button
                        onClick={() => setSelectedOrderInvoice(o)}
                        className="px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold flex items-center gap-1"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        <span>Invoice</span>
                      </button>

                      {nextStep && (
                        <button
                          onClick={() => updateOrderStatus(o.id, nextStep)}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1"
                        >
                          <span>{nextStep}</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      )}

                      <select
                        value={normStatus}
                        onChange={(e) => updateOrderStatus(o.id, e.target.value as OrderStatus)}
                        className="px-3 py-1.5 rounded-xl border border-stone-300 text-xs font-bold bg-white outline-hidden focus:border-emerald-600"
                      >
                        <option value="Pending">Pending</option>
                        <option value="Accepted">Accepted</option>
                        <option value="Preparing">Preparing</option>
                        <option value="Out for Delivery">Out for Delivery</option>
                        <option value="Delivered">Delivered</option>
                        <option value="Cancelled">Cancelled</option>
                      </select>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* =======================================================
          TAB C: FOOD & MENU MANAGEMENT
         ======================================================= */}
      {adminTab === 'menu' && (
        <div className="bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-xs space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-stone-100 pb-4">
            <div>
              <h3 className="text-lg font-black text-stone-900">
                Food Menu, Pricing & Student Offers ({menuItems.length})
              </h3>
              <p className="text-xs text-stone-500">
                Add dishes, upload photos to Firebase Storage, set Veg/Non-Veg categories, mark Student Specials, or toggle Sold Out.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={resetMenuToDefault}
                className="px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-xs flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Sync Default Menu</span>
              </button>
              <button
                onClick={openAddItemModal}
                className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>Add New Dish</span>
              </button>
            </div>
          </div>

          {/* Search & Category / Dietary Filters */}
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={menuSearch}
                onChange={(e) => setMenuSearch(e.target.value)}
                placeholder="Search dish name or category..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-200 text-xs outline-hidden focus:border-orange-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {['All', 'Thali', 'Meals', 'Snacks', 'Beverages', 'Combos'].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setMenuCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                    menuCategoryFilter === cat
                      ? 'bg-stone-900 text-white'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
              <select
                value={menuDietFilter}
                onChange={(e) => setMenuDietFilter(e.target.value as any)}
                className="px-3 py-1.5 rounded-xl border border-stone-200 text-xs font-bold bg-white outline-hidden"
              >
                <option value="all">All Dietary & Offers</option>
                <option value="veg">Pure Veg Only</option>
                <option value="non-veg">Non-Veg Only</option>
                <option value="special">Student Specials Only</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredMenuItems.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-2xl border border-stone-200 hover:border-orange-300 transition-colors flex gap-3 relative bg-stone-50/50"
              >
                <img
                  src={item.image}
                  alt={item.name}
                  className="w-20 h-20 rounded-xl object-cover shrink-0 bg-stone-200"
                />

                <div className="grow min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`w-3 h-3 rounded-xs border-2 flex items-center justify-center shrink-0 ${
                            item.dietary === 'veg' ? 'border-emerald-600' : 'border-rose-600'
                          }`}
                        >
                          <span
                            className={`w-1 h-1 rounded-full ${
                              item.dietary === 'veg' ? 'bg-emerald-600' : 'bg-rose-600'
                            }`}
                          />
                        </span>
                        <span className="text-[10px] font-bold text-orange-700 bg-orange-50 px-1.5 py-0.5 rounded-sm">
                          {item.category}
                        </span>
                        {item.isSpecialStudentOffer && (
                          <span className="text-[9px] font-black text-purple-800 bg-purple-100 px-1.5 py-0.5 rounded-sm">
                            Student Offer
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-black text-stone-900">₹{item.price}</span>
                    </div>
                    <h4 className="font-extrabold text-stone-900 text-xs truncate mt-1">
                      {item.name}
                    </h4>
                    <p className="text-[10px] text-stone-500 truncate mt-0.5">
                      {item.portionSize}
                    </p>
                  </div>

                  <div className="pt-2 flex items-center justify-between">
                    <button
                      onClick={() => toggleItemAvailability(item.id)}
                      className={`text-[10px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1 ${
                        item.isAvailable
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-red-100 text-red-800'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          item.isAvailable ? 'bg-emerald-600' : 'bg-red-600'
                        }`}
                      />
                      {item.isAvailable ? 'Available' : 'Sold Out'}
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openEditItemModal(item)}
                        className="p-1.5 rounded-lg bg-white border border-stone-200 hover:text-orange-600 text-stone-600"
                        title="Edit Dish"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          if (window.confirm(`Delete "${item.name}" from menu?`)) {
                            deleteMenuItem(item.id);
                          }
                        }}
                        className="p-1.5 rounded-lg bg-white border border-stone-200 hover:text-red-600 text-stone-600"
                        title="Delete Dish"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =======================================================
          TAB D: REVENUE & ANALYTICS (100% REAL FIRESTORE DATA)
         ======================================================= */}
      {adminTab === 'analytics' && (
        <div className="space-y-6">
          <div className="bg-white p-6 sm:p-8 rounded-3xl border border-stone-200/80 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-100 pb-4">
              <div>
                <h3 className="text-xl font-black text-stone-900">
                  Live Sales Reports (Firestore Real-Time Data)
                </h3>
                <p className="text-xs text-stone-500">
                  Computed directly from stored customer orders and meal subscriptions. No static/demo values.
                </p>
              </div>
              <div className="flex items-center gap-2 bg-stone-100 p-1 rounded-xl">
                {(['daily', 'weekly', 'monthly'] as const).map((period) => (
                  <button
                    key={period}
                    onClick={() => setAnalyticsPeriod(period)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold capitalize transition-colors ${
                      analyticsPeriod === period
                        ? 'bg-emerald-700 text-white shadow-xs'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    {period}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Dynamic Bar Chart */}
            <div className="pt-2">
              <div
                className={`grid gap-3 items-end h-56 pt-6 px-1 ${
                  revenueSeries.length === 7
                    ? 'grid-cols-7'
                    : revenueSeries.length === 4
                    ? 'grid-cols-4'
                    : 'grid-cols-6'
                }`}
              >
                {revenueSeries.map((col, idx) => {
                  const pct = col.amount > 0 ? Math.max(8, Math.round((col.amount / maxChartAmount) * 100)) : 4;
                  return (
                    <div key={idx} className="flex flex-col items-center gap-1.5 h-full justify-end group">
                      <span className="text-[10px] font-bold text-stone-700 text-center">
                        ₹{col.amount.toLocaleString('en-IN')}
                      </span>
                      <div className="w-full bg-stone-100 rounded-2xl relative overflow-hidden h-full flex items-end">
                        <div
                          className={`w-full rounded-2xl transition-all duration-500 ${
                            col.amount > 0
                              ? 'bg-gradient-to-t from-emerald-700 to-teal-500 group-hover:from-orange-600 group-hover:to-amber-500'
                              : 'bg-stone-200'
                          }`}
                          style={{ height: `${pct}%` }}
                          title={`${col.label}: ₹${col.amount} (${col.count} records)`}
                        />
                      </div>
                      <span className="text-[10px] font-bold text-stone-600 text-center truncate max-w-full">
                        {col.label}
                      </span>
                      <span className="text-[9px] text-stone-400">{col.count} ord</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Order & Subscription Statistics Breakdown */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-6 border-t border-stone-100 text-xs">
              <div className="p-4 bg-stone-50 rounded-2xl border border-stone-100">
                <span className="font-bold text-stone-500 block">Average Order Value</span>
                <p className="text-xl font-black text-stone-900 mt-1">₹{metrics.aov}</p>
                <p className="text-[10px] text-stone-500 mt-0.5">Across {metrics.totalOrdersCount - metrics.cancelledOrdersCount} valid orders</p>
              </div>
              <div className="p-4 bg-stone-50 rounded-2xl border border-stone-100">
                <span className="font-bold text-stone-500 block">Tiffin Subscription Value</span>
                <p className="text-xl font-black text-emerald-700 mt-1">
                  ₹{metrics.subscriptionRevenue.toLocaleString('en-IN')}
                </p>
                <p className="text-[10px] text-stone-500 mt-0.5">
                  {metrics.activeSubscriptionsCount} Active / {metrics.pausedSubscriptionsCount} Paused
                </p>
              </div>
              <div className="p-4 bg-stone-50 rounded-2xl border border-stone-100">
                <span className="font-bold text-stone-500 block">Confirmed Catering Value</span>
                <p className="text-xl font-black text-purple-700 mt-1">
                  ₹{metrics.cateringRevenue.toLocaleString('en-IN')}
                </p>
                <p className="text-[10px] text-stone-500 mt-0.5">{cateringBookings.length} total enquiries</p>
              </div>
              <div className="p-4 bg-stone-50 rounded-2xl border border-stone-100">
                <span className="font-bold text-stone-500 block">Registered Customer Base</span>
                <p className="text-xl font-black text-stone-900 mt-1">{metrics.totalRegisteredCustomers}</p>
                <p className="text-[10px] text-stone-500 mt-0.5">Verified Firestore user profiles</p>
              </div>
            </div>
          </div>

          {/* Best Sellers & Delivery Zones Side-by-Side */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-3xl border border-stone-200/80 shadow-xs space-y-4">
              <h4 className="text-base font-black text-stone-900 border-b border-stone-100 pb-3">
                Best-Selling Food Items Leaderboard
              </h4>
              {bestSellingItems.length === 0 ? (
                <p className="text-xs text-stone-400 py-8 text-center">
                  No dish sales recorded yet.
                </p>
              ) : (
                <div className="divide-y divide-stone-100">
                  {bestSellingItems.slice(0, 8).map((item, idx) => (
                    <div key={item.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-6 h-6 rounded-lg bg-stone-900 text-white font-black flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="font-bold text-stone-900 truncate">{item.name}</p>
                          <p className="text-[10px] text-stone-500">{item.category} • {item.qty} sold</p>
                        </div>
                      </div>
                      <span className="font-black text-emerald-700">₹{item.revenue.toLocaleString('en-IN')}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white p-6 rounded-3xl border border-stone-200/80 shadow-xs space-y-4">
              <h4 className="text-base font-black text-stone-900 border-b border-stone-100 pb-3">
                Dehradun Delivery Zone Demand
              </h4>
              {areaLeaderboard.length === 0 ? (
                <p className="text-xs text-stone-400 py-8 text-center">
                  Delivery area analytics populate automatically as orders come in.
                </p>
              ) : (
                <div className="divide-y divide-stone-100">
                  {areaLeaderboard.map((a) => (
                    <div key={a.area} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <MapPin className="w-4 h-4 text-orange-600 shrink-0" />
                        <span className="font-bold text-stone-900 truncate">{a.area}</span>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-black text-stone-900 block">₹{a.revenue.toLocaleString('en-IN')}</span>
                        <span className="text-[10px] text-stone-500">{a.ordersCount} orders</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =======================================================
          TAB E: CUSTOMER MANAGEMENT
         ======================================================= */}
      {adminTab === 'customers' && (
        <div className="bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-100 pb-4">
            <div>
              <h3 className="text-lg font-black text-stone-900">
                Registered Customers ({registeredUsers.length})
              </h3>
              <p className="text-xs text-stone-500">
                View customer profiles from Firestore /users, inspect their order history, and assign student offers or referral credits.
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder="Search customer, phone, hostel..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-200 text-xs outline-hidden focus:border-emerald-600"
              />
            </div>
          </div>

          {filteredCustomers.length === 0 ? (
            <p className="text-center py-10 text-stone-400 text-xs">
              No registered customer profiles match your search.
            </p>
          ) : (
            <div className="divide-y divide-stone-100">
              {filteredCustomers.map((cust) => {
                const custOrders = orders.filter(
                  (o) => o.userId === cust.id || (cust.email && o.email === cust.email)
                );
                const custSpent = custOrders
                  .filter((o) => o.orderStatus !== 'Cancelled')
                  .reduce((s, o) => s + (o.totalAmount || 0), 0);
                const custSubs = subscriptions.filter((s) => s.userId === cust.id && s.status === 'Active').length;

                return (
                  <div
                    key={cust.id}
                    className="py-4 first:pt-0 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <img
                        src={cust.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&q=80'}
                        alt={cust.name}
                        className="w-11 h-11 rounded-full object-cover border border-stone-200 shrink-0"
                      />
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-black text-sm text-stone-900">{cust.name}</span>
                          <span
                            className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                              cust.role === 'admin'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-stone-100 text-stone-700'
                            }`}
                          >
                            {cust.role === 'admin' ? 'Owner' : 'Student Customer'}
                          </span>
                          {(cust.customDiscountPercent || 0) > 0 && (
                            <span className="text-[10px] font-bold bg-orange-100 text-orange-800 px-2 py-0.5 rounded-full">
                              {cust.customDiscountPercent}% Student Offer
                            </span>
                          )}
                          {(cust.referralCredits || 0) > 0 && (
                            <span className="text-[10px] font-bold bg-purple-100 text-purple-800 px-2 py-0.5 rounded-full">
                              ₹{cust.referralCredits} Credits
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-stone-600 truncate">
                          {cust.email} {cust.phone ? `• ${cust.phone}` : ''}
                        </p>
                        <p className="text-[11px] text-stone-500">
                          {cust.collegeOrHostel || 'Dehradun'} ({cust.area || 'Campus Area'}) • Referral:{' '}
                          <span className="font-mono font-bold text-stone-700">{cust.referralCode || 'N/A'}</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 shrink-0">
                      <div className="text-left lg:text-right mr-2">
                        <p className="text-xs font-black text-stone-900">
                          {custOrders.length} Orders • ₹{custSpent.toLocaleString('en-IN')}
                        </p>
                        <p className="text-[10px] text-stone-500">{custSubs} Active Tiffin(s)</p>
                      </div>

                      <button
                        onClick={() => setSelectedCustomerHistory(cust)}
                        className="px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold"
                      >
                        Order History
                      </button>

                      <button
                        onClick={() => {
                          setEditingCustomerOffer(cust);
                          setOfferDiscountPercent(cust.customDiscountPercent || 0);
                          setOfferReferralCredits(cust.referralCredits || 0);
                          setOfferNote(cust.studentOfferNote || '');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-800 border border-orange-200 text-xs font-bold flex items-center gap-1"
                      >
                        <Award className="w-3.5 h-3.5" />
                        <span>Offers / Credits</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =======================================================
          TAB F: BIRTHDAY PARTY & CATERING BOOKINGS
         ======================================================= */}
      {adminTab === 'catering' && (
        <div className="bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-100 pb-4">
            <div>
              <h3 className="text-lg font-black text-stone-900 flex items-center gap-2">
                <Cake className="w-5 h-5 text-purple-600" />
                <span>Birthday Party & Event Catering ({cateringBookings.length})</span>
              </h3>
              <p className="text-xs text-stone-500">
                Review incoming enquiries from students, send quotations, and update catering status.
              </p>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {['All', 'Enquiry Received', 'Quotation Sent', 'Confirmed', 'Completed', 'Cancelled'].map((st) => (
                <button
                  key={st}
                  onClick={() => setCateringStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                    cateringStatusFilter === st
                      ? 'bg-purple-900 text-white'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-stone-100">
            {filteredCatering.length === 0 ? (
              <p className="text-center py-8 text-stone-400 text-xs">No catering bookings match filter.</p>
            ) : (
              filteredCatering.map((booking) => (
                <div key={booking.id} className="py-5 first:pt-0 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-black text-sm text-stone-900">#{booking.id}</span>
                        <span className="text-xs font-bold text-stone-700">• {booking.clientName}</span>
                        <span className="text-xs text-stone-500">({booking.phone})</span>
                        <span className="text-[10px] font-black uppercase tracking-wider bg-purple-100 text-purple-900 px-2 py-0.5 rounded-full">
                          {booking.eventType}
                        </span>
                      </div>
                      <p className="text-xs text-stone-600 mt-1">
                        <strong>Package:</strong> {booking.packageTitle} • <strong>Guests:</strong> {booking.guestCount} People
                      </p>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <span className="text-base font-black text-stone-900">
                          ₹{booking.estimatedBudget.toLocaleString('en-IN')}
                        </span>
                        <p className="text-[10px] text-stone-500">Estimated Budget</p>
                      </div>

                      <select
                        value={booking.status}
                        onChange={(e) => updateCateringStatus(booking.id, e.target.value as CateringStatus)}
                        className="px-3 py-1.5 rounded-xl border border-stone-300 text-xs font-bold bg-white outline-hidden focus:border-purple-600"
                      >
                        <option value="Enquiry Received">Enquiry Received</option>
                        <option value="Quotation Sent">Quotation Sent</option>
                        <option value="Confirmed">Confirmed</option>
                        <option value="Completed">Completed</option>
                        <option value="Cancelled">Cancelled</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3 bg-stone-50 rounded-2xl text-xs text-stone-700">
                    <div>
                      <p><strong>Date & Time:</strong> {booking.eventDate} at {booking.eventTime}</p>
                      <p><strong>Venue Location:</strong> {booking.eventLocation}</p>
                      {booking.specialRequests && (
                        <p className="text-orange-700 italic mt-1"><strong>Special:</strong> "{booking.specialRequests}"</p>
                      )}
                    </div>
                    <div>
                      <p><strong>Starters:</strong> {booking.selectedStarters?.join(', ') || 'Standard'}</p>
                      <p><strong>Mains:</strong> {booking.selectedMains?.join(', ') || 'Standard'}</p>
                      <p><strong>Desserts:</strong> {booking.selectedDesserts?.join(', ') || 'Standard'}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1 text-xs">
                    <a
                      href={`https://wa.me/91${booking.phone.replace(/\D/g, '')}?text=Hi%20${encodeURIComponent(booking.clientName)},%20this%20is%20Sonakshi%20from%20Taste%20of%20Food%20regarding%20your%20catering%20booking%20%23${booking.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold hover:bg-emerald-100 flex items-center gap-1"
                    >
                      <MessageCircle className="w-3 h-3" />
                      Contact Client on WhatsApp
                    </a>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* =======================================================
          TAB G: SUBSCRIPTIONS
         ======================================================= */}
      {adminTab === 'subscriptions' && (
        <div className="bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-xs space-y-4">
          <h3 className="text-lg font-black text-stone-900 border-b border-stone-100 pb-3">
            Student Tiffin Subscriptions ({subscriptions.length})
          </h3>

          {subscriptions.length === 0 ? (
            <p className="text-center py-8 text-stone-400 text-xs">
              No tiffin subscriptions recorded in Firestore yet.
            </p>
          ) : (
            <div className="divide-y divide-stone-100">
              {subscriptions.map((s) => (
                <div key={s.id} className="py-4 first:pt-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-black text-sm text-stone-900">{s.customerName}</span>
                      <span className="text-xs text-stone-500">({s.phone})</span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          s.status === 'Active' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {s.status}
                      </span>
                    </div>
                    <p className="text-xs text-stone-600">
                      <strong>Plan:</strong> {s.planTitle} ({s.mealSlot.toUpperCase()}) • {s.dietary.toUpperCase()}
                    </p>
                    <p className="text-[11px] text-stone-500">
                      <strong>Hostel:</strong> {s.hostelName}, {s.deliveryAddress} ({s.area})
                    </p>
                    <p className="text-[10px] text-stone-400">
                      Days: {s.remainingDays} remaining of {s.totalDays} • Valid {s.startDate} to {s.endDate}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-base font-black text-stone-900">₹{s.totalAmount}</p>
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                      ₹{s.pricePerDay}/day rate
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* =======================================================
          TAB H: CUSTOMER REVIEWS
         ======================================================= */}
      {adminTab === 'reviews' && (
        <div className="bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-xs space-y-4">
          <h3 className="text-lg font-black text-stone-900 border-b border-stone-100 pb-3">
            Customer Feedback & Reviews ({feedbacks.length})
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {feedbacks.map((f) => (
              <div key={f.id} className="p-4 rounded-2xl border border-stone-200 bg-stone-50/50 space-y-2 flex flex-col justify-between">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-xs text-stone-900">{f.userName}</span>
                      {f.verifiedStudent && (
                        <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded-full font-bold">
                          Verified
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 text-amber-500 text-xs font-bold">
                      <Star className="w-3.5 h-3.5 fill-amber-500" />
                      <span>{f.rating}</span>
                    </div>
                  </div>
                  <p className="text-[11px] text-stone-500">{f.college}</p>
                  <p className="text-xs text-stone-700 italic">"{f.comment}"</p>
                  {f.dishName && (
                    <span className="text-[10px] font-semibold text-orange-700 bg-orange-50 px-2 py-0.5 rounded-md inline-block">
                      Dish: {f.dishName}
                    </span>
                  )}
                </div>

                <div className="pt-2 border-t border-stone-200/60 flex items-center justify-between text-[11px]">
                  <span className="text-stone-400 font-mono text-[10px]">ID: {f.id}</span>
                  <button
                    onClick={() => {
                      if (window.confirm(`Delete review from ${f.userName}?`)) {
                        deleteFeedback(f.id);
                      }
                    }}
                    className="text-red-600 hover:text-red-700 font-bold flex items-center gap-1 hover:underline transition-colors"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Delete Review</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =======================================================
          TAB I: BUSINESS SETTINGS (FIRESTORE /settings/business)
         ======================================================= */}
      {adminTab === 'settings' && (
        <form onSubmit={handleSaveSettings} className="space-y-6">
          {/* Restaurant & Contact Info */}
          <div className="bg-white rounded-3xl border border-stone-200/80 p-6 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-100 pb-4">
              <div>
                <h3 className="text-lg font-black text-stone-900">
                  Restaurant Profile, Delivery & Tax Configuration
                </h3>
                <p className="text-xs text-stone-500">
                  Changes saved here sync live across Navbar, Footer, Cart, Checkout, and Invoices.
                </p>
              </div>
              <button
                type="submit"
                disabled={isSavingSettings}
                className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md disabled:opacity-60"
              >
                {isSavingSettings ? 'Saving to Firestore...' : 'Save Business Settings'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-bold text-stone-700 mb-1">Restaurant Name</label>
                <input
                  type="text"
                  required
                  value={settingsForm.restaurantName}
                  onChange={(e) => setSettingsForm({ ...settingsForm, restaurantName: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-200 outline-hidden focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">Owner Name</label>
                <input
                  type="text"
                  required
                  value={settingsForm.ownerName}
                  onChange={(e) => setSettingsForm({ ...settingsForm, ownerName: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-200 outline-hidden focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">Tagline</label>
                <input
                  type="text"
                  value={settingsForm.tagline}
                  onChange={(e) => setSettingsForm({ ...settingsForm, tagline: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-200 outline-hidden focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">Contact & WhatsApp Number</label>
                <input
                  type="tel"
                  required
                  value={settingsForm.phone}
                  onChange={(e) => setSettingsForm({ ...settingsForm, phone: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-200 outline-hidden focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">Owner Contact Email</label>
                <input
                  type="email"
                  required
                  value={settingsForm.email}
                  onChange={(e) => setSettingsForm({ ...settingsForm, email: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-200 outline-hidden focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">Official Website URL</label>
                <input
                  type="url"
                  value={settingsForm.websiteUrl}
                  onChange={(e) => setSettingsForm({ ...settingsForm, websiteUrl: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-200 font-mono outline-hidden focus:border-emerald-600"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block font-bold text-stone-700 mb-1">Kitchen Location & Invoice FSSAI Notice</label>
                <input
                  type="text"
                  value={settingsForm.fssaiNotice}
                  onChange={(e) => setSettingsForm({ ...settingsForm, fssaiNotice: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-200 outline-hidden focus:border-emerald-600"
                />
              </div>
            </div>

            {/* Delivery & GST Charges */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-stone-100 text-xs">
              <div>
                <label className="block font-bold text-stone-700 mb-1">Standard Delivery Charge (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={settingsForm.deliveryCharge}
                  onChange={(e) => setSettingsForm({ ...settingsForm, deliveryCharge: Number(e.target.value) })}
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-200 outline-hidden"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">Free Delivery Threshold (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={settingsForm.freeDeliveryThreshold}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, freeDeliveryThreshold: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-200 outline-hidden"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">Referral Reward (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={settingsForm.referralDiscountAmount}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, referralDiscountAmount: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-200 outline-hidden"
                />
              </div>

              <div className="p-3 bg-stone-50 rounded-2xl border border-stone-200 space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="gstToggle" className="font-bold text-stone-800">
                    Enable GST (%)
                  </label>
                  <input
                    id="gstToggle"
                    type="checkbox"
                    checked={settingsForm.gstEnabled}
                    onChange={(e) => setSettingsForm({ ...settingsForm, gstEnabled: e.target.checked })}
                    className="rounded-sm text-emerald-600"
                  />
                </div>
                <input
                  type="number"
                  min={0}
                  max={28}
                  disabled={!settingsForm.gstEnabled}
                  value={settingsForm.gstPercent}
                  onChange={(e) => setSettingsForm({ ...settingsForm, gstPercent: Number(e.target.value) })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white disabled:opacity-50"
                />
              </div>
            </div>
          </div>

          {/* Promo Coupons & Delivery Areas */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Promo Coupons */}
            <div className="bg-white rounded-3xl border border-stone-200/80 p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-2 border-b border-stone-100 pb-3">
                <Tag className="w-4 h-4 text-orange-600" />
                <h4 className="text-base font-black text-stone-900">Promotional Coupon Codes</h4>
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto">
                {settingsForm.coupons.map((c) => (
                  <div key={c.code} className="p-3 rounded-2xl bg-stone-50 border border-stone-200 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-mono font-black text-stone-900">{c.code}</span>
                      <span className="ml-2 text-stone-600">
                        {c.discountPercent}% off (max ₹{c.maxDiscount}) • Min ₹{c.minOrder}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleCoupon(c.code)}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          c.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-600'
                        }`}
                      >
                        {c.isActive ? 'Active' : 'Paused'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCoupon(c.code)}
                        className="text-stone-400 hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-4 bg-amber-50/70 rounded-2xl border border-amber-200 space-y-3 text-xs">
                <p className="font-bold text-stone-900">Create New Promo Code</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <input
                    type="text"
                    value={newCouponCode}
                    onChange={(e) => setNewCouponCode(e.target.value.toUpperCase())}
                    placeholder="CODE20"
                    className="px-2.5 py-2 rounded-xl border border-stone-200 bg-white font-mono font-bold uppercase"
                  />
                  <input
                    type="number"
                    value={newCouponPercent}
                    onChange={(e) => setNewCouponPercent(Number(e.target.value))}
                    placeholder="% Off"
                    className="px-2.5 py-2 rounded-xl border border-stone-200 bg-white"
                  />
                  <input
                    type="number"
                    value={newCouponMax}
                    onChange={(e) => setNewCouponMax(Number(e.target.value))}
                    placeholder="Max ₹"
                    className="px-2.5 py-2 rounded-xl border border-stone-200 bg-white"
                  />
                  <input
                    type="number"
                    value={newCouponMin}
                    onChange={(e) => setNewCouponMin(Number(e.target.value))}
                    placeholder="Min ₹"
                    className="px-2.5 py-2 rounded-xl border border-stone-200 bg-white"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddCoupon}
                  className="px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs"
                >
                  + Add Coupon
                </button>
              </div>
            </div>

            {/* Hostel Delivery Areas */}
            <div className="bg-white rounded-3xl border border-stone-200/80 p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-2 border-b border-stone-100 pb-3">
                <MapPin className="w-4 h-4 text-orange-600" />
                <h4 className="text-base font-black text-stone-900">Hostel & Campus Delivery Zones</h4>
              </div>

              <div className="flex flex-wrap gap-2 max-h-60 overflow-y-auto">
                {settingsForm.deliveryAreas.map((areaName) => (
                  <span
                    key={areaName}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-100 text-stone-800 text-xs font-bold"
                  >
                    <span>{areaName}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveDeliveryArea(areaName)}
                      className="text-stone-400 hover:text-red-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>

              <div className="flex gap-2 pt-2 text-xs">
                <input
                  type="text"
                  value={newAreaInput}
                  onChange={(e) => setNewAreaInput(e.target.value)}
                  placeholder="e.g. Subhash Nagar & Clement Town PGs"
                  className="grow px-3 py-2 rounded-xl border border-stone-200 outline-hidden"
                />
                <button
                  type="button"
                  onClick={handleAddDeliveryArea}
                  className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold shrink-0"
                >
                  + Add Zone
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* =======================================================
          TAB J: FIREBASE CLOUD STATUS & DOMAIN CHECKLIST
         ======================================================= */}
      {adminTab === 'firebase' && (
        <div className="bg-white rounded-3xl border border-stone-200/80 p-6 sm:p-8 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-100 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <h3 className="text-xl font-black text-stone-900">
                  Firebase Cloud & Vercel Domain Status
                </h3>
              </div>
              <p className="text-xs text-stone-500 mt-0.5">
                Real-time connection to Cloud Firestore, Firebase Auth, Cloud Storage, and domain checklist.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={async () => {
                  setIsSyncingFirebase(true);
                  const health = await getFirebaseHealth();
                  setFirebaseStatus(health);
                  setIsSyncingFirebase(false);
                  showToast('Firebase connection test completed!');
                }}
                disabled={isSyncingFirebase}
                className="px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-colors"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${isSyncingFirebase ? 'animate-spin' : ''}`} />
                <span>Verify Live Connection</span>
              </button>

              <button
                onClick={async () => {
                  setIsSyncingFirebase(true);
                  const res = await seedFirestoreIfEmpty();
                  const health = await getFirebaseHealth();
                  setFirebaseStatus(health);
                  setIsSyncingFirebase(false);
                  showToast(res.message);
                }}
                disabled={isSyncingFirebase}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Seed Products & Admins</span>
              </button>

              <button
                onClick={async () => {
                  setIsRunningTestWrite(true);
                  const res = await testSaveOrderAndPartyBooking();
                  setTestRunResults(res);
                  const health = await getFirebaseHealth();
                  setFirebaseStatus(health);
                  setIsRunningTestWrite(false);
                  showToast(res.success ? 'Test write verified in Firestore!' : 'Notice: Check test logs.');
                }}
                disabled={isRunningTestWrite}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-colors"
              >
                <CheckCircle className={`w-3.5 h-3.5 ${isRunningTestWrite ? 'animate-spin' : ''}`} />
                <span>Run Test Write</span>
              </button>

              <button
                onClick={async () => {
                  const res = await cleanupTestRecords();
                  const health = await getFirebaseHealth();
                  setFirebaseStatus(health);
                  showToast(`Cleaned up ${res.deletedOrdersCount} test orders and ${res.deletedBookingsCount} test bookings.`);
                }}
                className="px-4 py-2 rounded-xl bg-stone-700 hover:bg-stone-800 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Purge Test Records</span>
              </button>
            </div>
          </div>

          {/* Domain Setup Info */}
          <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200 text-xs text-amber-950 space-y-1.5">
            <p className="font-black text-amber-900">Target Production Domain Configuration:</p>
            <p>
              Target Domain: <code className="font-mono font-bold bg-white px-1.5 py-0.5 rounded border border-amber-200">https://taste-of-food.vercel.app</code> (Status: Pending Vercel domain verification)
            </p>
            <p className="text-[11px] text-amber-800">
              Ensure <strong>taste-of-food.vercel.app</strong> is added in both Vercel Project Settings → Domains and Firebase Console → Authentication → Settings → Authorized domains.
            </p>
          </div>

          {testRunResults && (
            <div className={`p-4 rounded-2xl border ${testRunResults.success ? 'bg-emerald-50 border-emerald-300' : 'bg-amber-50 border-amber-300'} space-y-2`}>
              <div className="flex items-center justify-between font-black text-xs text-stone-900">
                <span>Firestore Live Write Results (Order #{testRunResults.orderId} & Booking #{testRunResults.bookingId})</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white border border-stone-200">
                  {testRunResults.success ? 'PASSED' : 'CHECK'}
                </span>
              </div>
              <div className="bg-stone-900 text-emerald-400 p-3 rounded-xl font-mono text-[11px] space-y-1 overflow-x-auto">
                {testRunResults.details.map((line, idx) => (
                  <div key={idx}>{line}</div>
                ))}
              </div>
            </div>
          )}

          {/* Collections Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 text-center">
            {[
              { name: 'users', label: 'Users', count: firebaseStatus?.collectionsStatus?.users ?? registeredUsers.length },
              { name: 'products', label: 'Products', count: firebaseStatus?.collectionsStatus?.products || menuItems.length },
              { name: 'orders', label: 'Orders', count: firebaseStatus?.collectionsStatus?.orders ?? orders.length },
              { name: 'subscriptions', label: 'Tiffins', count: firebaseStatus?.collectionsStatus?.subscriptions ?? subscriptions.length },
              { name: 'partyBookings', label: 'Catering', count: firebaseStatus?.collectionsStatus?.partyBookings ?? cateringBookings.length },
              { name: 'reviews', label: 'Reviews', count: firebaseStatus?.collectionsStatus?.reviews || feedbacks.length },
              { name: 'settings', label: 'Settings', count: 1 },
              { name: 'admins', label: 'Admins', count: firebaseStatus?.collectionsStatus?.admins || 2 }
            ].map((c) => (
              <div key={c.name} className="p-3 bg-stone-50 rounded-2xl border border-stone-200">
                <span className="text-xl font-black text-stone-900 block">{c.count}</span>
                <span className="text-[10px] font-bold text-stone-700 block">{c.label}</span>
                <span className="text-[9px] font-mono text-orange-600 block">/{c.name}</span>
              </div>
            ))}
          </div>

          {/* Storage Verification */}
          <div className="p-5 bg-gradient-to-r from-orange-50/80 to-amber-50/80 rounded-2xl border border-orange-200/90 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Camera className="w-4 h-4 text-orange-600" />
                  <h4 className="text-sm font-black text-stone-900">
                    Firebase Storage: Dish Image Upload & Security Verification
                  </h4>
                </div>
                <p className="text-xs text-stone-600">
                  Bucket: <code className="font-mono text-orange-800">polished-tendril-4smzh.firebasestorage.app</code>
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  setIsRunningStorageTest(true);
                  try {
                    const res = await runStorageDishImageVerification();
                    setStorageTestResults(res);
                    showToast(res.success ? 'Storage image test passed!' : 'Storage test finished.');
                  } catch (e: any) {
                    showToast(`Test error: ${e.message}`);
                  } finally {
                    setIsRunningStorageTest(false);
                  }
                }}
                disabled={isRunningStorageTest}
                className="px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs flex items-center gap-2 shrink-0"
              >
                {isRunningStorageTest ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                <span>Run Storage Upload & Security Test</span>
              </button>
            </div>

            {storageTestResults && (
              <div className="bg-stone-900 text-emerald-400 p-3 rounded-xl font-mono text-[11px] space-y-1 overflow-x-auto">
                {storageTestResults.logs.map((line, idx) => (
                  <div key={idx}>{line}</div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =======================================================
          MODAL 1: ADD / EDIT FOOD ITEM
         ======================================================= */}
      {itemModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div
            className="bg-white rounded-3xl max-w-xl w-full overflow-hidden shadow-2xl border border-stone-200 relative max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-orange-600 to-amber-600 text-white p-6 flex items-center justify-between">
              <div>
                <h3 className="text-xl sm:text-2xl font-black">
                  {editingItem ? 'Edit Food Item' : 'Add New Food Item'}
                </h3>
                <p className="text-xs text-amber-100 mt-0.5">
                  Configure dish details, pricing, Firebase Storage photo, and Student Special flags.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setItemModalOpen(false)}
                className="p-2 rounded-full bg-white/20 hover:bg-white/30 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveItem} className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Dish Name (English) *</label>
                  <input
                    type="text"
                    required
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    placeholder="e.g. Pahadi Rajma Chawal"
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs outline-hidden focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Hindi Name (Optional)</label>
                  <input
                    type="text"
                    value={itemHindiName}
                    onChange={(e) => setItemHindiName(e.target.value)}
                    placeholder="e.g. पहाड़ी राजमा चावल"
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs outline-hidden focus:border-orange-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Description *</label>
                <textarea
                  rows={2}
                  required
                  value={itemDescription}
                  onChange={(e) => setItemDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs outline-hidden focus:border-orange-500 resize-none"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Price (₹) *</label>
                  <input
                    type="number"
                    required
                    value={itemPrice}
                    onChange={(e) => setItemPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs outline-hidden focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Original Price (₹)</label>
                  <input
                    type="number"
                    value={itemOriginalPrice}
                    onChange={(e) => setItemOriginalPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs outline-hidden focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Category</label>
                  <select
                    value={itemCategory}
                    onChange={(e) => setItemCategory(e.target.value as MealCategory)}
                    className="w-full px-2 py-2 rounded-xl border border-stone-200 text-xs outline-hidden bg-white"
                  >
                    <option value="Thali">Thali</option>
                    <option value="Meals">Meals</option>
                    <option value="Snacks">Snacks</option>
                    <option value="Beverages">Beverages</option>
                    <option value="Combos">Combos</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Dietary</label>
                  <select
                    value={itemDietary}
                    onChange={(e) => setItemDietary(e.target.value as DietaryType)}
                    className="w-full px-2 py-2 rounded-xl border border-stone-200 text-xs outline-hidden bg-white"
                  >
                    <option value="veg">Pure Veg</option>
                    <option value="non-veg">Non-Veg</option>
                  </select>
                </div>
              </div>

              {/* Firebase Storage Dish Photo Upload */}
              <div className="p-4 bg-orange-50/60 rounded-2xl border border-orange-200/80 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Camera className="w-4 h-4 text-orange-600" />
                    <label className="text-xs font-black text-stone-900 uppercase tracking-wide">
                      Dish Photo (Firebase Storage)
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                  <div className="relative aspect-4/3 rounded-xl overflow-hidden bg-stone-100 border border-stone-200 flex items-center justify-center">
                    {imagePreviewUrl || itemImage ? (
                      <img src={imagePreviewUrl || itemImage} alt="Preview" className="w-full h-full object-cover" />
                    ) : (
                      <ImageIcon className="w-7 h-7 text-stone-400" />
                    )}
                    {isUploadingImage && (
                      <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center text-white">
                        <Loader2 className="w-6 h-6 animate-spin text-orange-400 mb-1" />
                        <span className="text-[10px] font-bold">{uploadProgress || 0}%</span>
                      </div>
                    )}
                  </div>

                  <div className="sm:col-span-2 space-y-2">
                    <div className="flex flex-wrap gap-2">
                      <label className="cursor-pointer px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs flex items-center gap-1.5">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{itemImage ? 'Replace Photo' : 'Upload Photo'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          onChange={handleImageFileSelect}
                          className="hidden"
                          disabled={isUploadingImage}
                        />
                      </label>
                      {(itemImage || imagePreviewUrl) && (
                        <button
                          type="button"
                          onClick={handleRemoveDishPhoto}
                          disabled={isUploadingImage}
                          className="px-3 py-2 rounded-xl bg-white border border-stone-200 text-rose-700 font-bold text-xs"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    {uploadError && <p className="text-[11px] text-rose-700">{uploadError}</p>}
                    <input
                      type="url"
                      required
                      value={itemImage}
                      onChange={(e) => {
                        setItemImage(e.target.value);
                        setImagePreviewUrl(e.target.value);
                      }}
                      placeholder="https://..."
                      className="w-full px-3 py-1.5 rounded-xl border border-stone-200 bg-white text-[11px] font-mono outline-hidden"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Portion Size</label>
                  <input
                    type="text"
                    value={itemPortionSize}
                    onChange={(e) => setItemPortionSize(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Spice Level</label>
                  <select
                    value={itemSpice}
                    onChange={(e) => setItemSpice(e.target.value as any)}
                    className="w-full px-2 py-2 rounded-xl border border-stone-200 text-xs outline-hidden bg-white"
                  >
                    <option value="Mild">Mild</option>
                    <option value="Medium">Medium</option>
                    <option value="Spicy">Spicy</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Included Items (Comma separated)</label>
                <input
                  type="text"
                  value={itemInclusions}
                  onChange={(e) => setItemInclusions(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs outline-hidden"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-xs">
                <label className="flex items-center gap-2 p-2.5 rounded-xl bg-stone-50 border border-stone-200 cursor-pointer font-bold text-stone-800">
                  <input
                    type="checkbox"
                    checked={itemIsAvailable}
                    onChange={(e) => setItemIsAvailable(e.target.checked)}
                    className="rounded-sm text-emerald-600"
                  />
                  <span>In Stock</span>
                </label>
                <label className="flex items-center gap-2 p-2.5 rounded-xl bg-stone-50 border border-stone-200 cursor-pointer font-bold text-stone-800">
                  <input
                    type="checkbox"
                    checked={itemIsPopular}
                    onChange={(e) => setItemIsPopular(e.target.checked)}
                    className="rounded-sm text-orange-600"
                  />
                  <span>Popular Pick</span>
                </label>
                <label className="flex items-center gap-2 p-2.5 rounded-xl bg-purple-50 border border-purple-200 cursor-pointer font-bold text-purple-900">
                  <input
                    type="checkbox"
                    checked={itemIsSpecialOffer}
                    onChange={(e) => setItemIsSpecialOffer(e.target.checked)}
                    className="rounded-sm text-purple-600"
                  />
                  <span>Student Offer</span>
                </label>
              </div>

              <div className="pt-3 flex gap-3">
                <button
                  type="button"
                  onClick={() => setItemModalOpen(false)}
                  className="w-1/3 py-2.5 rounded-xl border border-stone-300 text-stone-700 font-bold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="grow py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs shadow-md"
                >
                  {editingItem ? 'Update Food Item' : 'Add Item to Menu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =======================================================
          MODAL 2: OWNER ORDER INVOICE / DETAILS
         ======================================================= */}
      {selectedOrderInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-stone-200 max-h-[92vh] flex flex-col">
            <div className="bg-stone-900 text-white p-6 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider bg-orange-600 px-2 py-0.5 rounded-full">
                  Owner Order Record #{selectedOrderInvoice.id}
                </span>
                <h3 className="text-xl font-black mt-1">{selectedOrderInvoice.customerName}</h3>
                <p className="text-xs text-stone-300">{selectedOrderInvoice.phone} • {selectedOrderInvoice.email}</p>
              </div>
              <button
                onClick={() => setSelectedOrderInvoice(null)}
                className="p-2 rounded-full bg-white/15 hover:bg-white/25 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="p-3 bg-stone-50 rounded-2xl border border-stone-200 space-y-1">
                <p><strong>Hostel/PG:</strong> {selectedOrderInvoice.hostelName}</p>
                <p><strong>Address:</strong> {selectedOrderInvoice.address} ({selectedOrderInvoice.area})</p>
                {selectedOrderInvoice.deliveryInstructions && (
                  <p className="text-orange-700"><strong>Note:</strong> {selectedOrderInvoice.deliveryInstructions}</p>
                )}
              </div>

              <div className="divide-y divide-stone-100 border border-stone-200 rounded-2xl">
                {selectedOrderInvoice.items.map((ci, i) => (
                  <div key={i} className="px-3 py-2.5 flex justify-between">
                    <span>{ci.quantity}x {ci.item.name}</span>
                    <span className="font-bold">₹{ci.item.price * ci.quantity}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-1 pt-2 border-t border-stone-200">
                <div className="flex justify-between"><span>Subtotal</span><span>₹{selectedOrderInvoice.subtotal}</span></div>
                <div className="flex justify-between"><span>Delivery</span><span>₹{selectedOrderInvoice.deliveryCharge}</span></div>
                {(selectedOrderInvoice.gstAmount || 0) > 0 && (
                  <div className="flex justify-between"><span>GST</span><span>₹{selectedOrderInvoice.gstAmount}</span></div>
                )}
                {selectedOrderInvoice.discount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-bold"><span>Discount</span><span>- ₹{selectedOrderInvoice.discount}</span></div>
                )}
                <div className="flex justify-between text-base font-black pt-2 border-t border-stone-200">
                  <span>Total</span>
                  <span className="text-orange-600">₹{selectedOrderInvoice.totalAmount}</span>
                </div>
              </div>
            </div>

            <div className="p-4 bg-stone-50 border-t border-stone-200 flex justify-between">
              <button
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl bg-stone-900 text-white font-bold text-xs flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Bill
              </button>
              <button
                onClick={() => setSelectedOrderInvoice(null)}
                className="px-4 py-2 rounded-xl bg-stone-200 text-stone-800 font-bold text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =======================================================
          MODAL 3: CUSTOMER ORDER HISTORY
         ======================================================= */}
      {selectedCustomerHistory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-xl w-full overflow-hidden shadow-2xl border border-stone-200 max-h-[88vh] flex flex-col">
            <div className="bg-stone-900 text-white p-5 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-black">{selectedCustomerHistory.name} — Order History</h3>
                <p className="text-xs text-stone-300">
                  {selectedCustomerHistory.email} • {selectedCustomerHistory.collegeOrHostel}
                </p>
              </div>
              <button
                onClick={() => setSelectedCustomerHistory(null)}
                className="p-2 rounded-full bg-white/15 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-3 text-xs">
              {orders.filter(
                (o) =>
                  o.userId === selectedCustomerHistory.id ||
                  (selectedCustomerHistory.email && o.email === selectedCustomerHistory.email)
              ).length === 0 ? (
                <p className="text-center py-8 text-stone-500">No orders found for this customer yet.</p>
              ) : (
                orders
                  .filter(
                    (o) =>
                      o.userId === selectedCustomerHistory.id ||
                      (selectedCustomerHistory.email && o.email === selectedCustomerHistory.email)
                  )
                  .map((o) => (
                    <div key={o.id} className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200 space-y-1">
                      <div className="flex justify-between font-bold">
                        <span>#{o.id} • {normalizeOrderStatus(o.orderStatus)}</span>
                        <span className="text-orange-600">₹{o.totalAmount}</span>
                      </div>
                      <p className="text-stone-600">
                        {o.items.map((ci) => `${ci.quantity}x ${ci.item.name}`).join(', ')}
                      </p>
                      <p className="text-[10px] text-stone-400">
                        {o.paymentStatus} • {parseOrderDate(o)?.toLocaleDateString('en-IN') || o.createdAt}
                      </p>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* =======================================================
          MODAL 4: MANAGE CUSTOMER STUDENT OFFER & REFERRAL CREDITS
         ======================================================= */}
      {editingCustomerOffer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await updateCustomerOffer(editingCustomerOffer.id, {
                customDiscountPercent: Number(offerDiscountPercent) || 0,
                referralCredits: Number(offerReferralCredits) || 0,
                studentOfferNote: offerNote.trim()
              });
              setEditingCustomerOffer(null);
            }}
            className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-stone-200 p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div>
                <h3 className="text-lg font-black text-stone-900">Student Offer & Credits</h3>
                <p className="text-stone-500">{editingCustomerOffer.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingCustomerOffer(null)}
                className="p-1.5 rounded-full bg-stone-100 text-stone-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block font-bold text-stone-700 mb-1">Custom Student Discount (%)</label>
              <input
                type="number"
                min={0}
                max={50}
                value={offerDiscountPercent}
                onChange={(e) => setOfferDiscountPercent(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 outline-hidden"
              />
            </div>

            <div>
              <label className="block font-bold text-stone-700 mb-1">Referral Bonus Credits (₹)</label>
              <input
                type="number"
                min={0}
                value={offerReferralCredits}
                onChange={(e) => setOfferReferralCredits(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 outline-hidden"
              />
            </div>

            <div>
              <label className="block font-bold text-stone-700 mb-1">Owner Offer Note</label>
              <input
                type="text"
                value={offerNote}
                onChange={(e) => setOfferNote(e.target.value)}
                placeholder="e.g. Monthly Tiffin VIP Bonus / UPES Hostel Wing Lead"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 outline-hidden"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingCustomerOffer(null)}
                className="w-1/3 py-2.5 rounded-xl border border-stone-300 font-bold text-stone-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="grow py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold"
              >
                Save Customer Offer
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
