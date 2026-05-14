import { db, collection, doc, addDoc, setDoc, updateDoc, deleteDoc, getDocs, getDoc, onSnapshot, query, where, orderBy, limit, writeBatch, runTransaction, serverTimestamp, increment, Timestamp, auth } from '../lib/db';

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { 
  Search, 
  Plus, 
  Minus, 
  Trash2, 
  CreditCard, 
  Banknote,
  Calculator,
  Scale,
  ShoppingCart,
  ChevronLeft,
  ChevronDown,
  Filter,
  Barcode,
  Calendar,
  X,
  User,
  Hash,
  ArrowLeft,
  Loader2,
  FileText,
  Save,
  Printer,
  CheckCircle2,
  AlertTriangle,
  Camera,
  Gift,
  LayoutGrid,
  ImageIcon,
  ShoppingBag,
  Zap
} from 'lucide-react';


import { Product, Customer, SaleItem, SaleType, PaymentType, Sale, ProductBatch } from '../types';
import { cn } from '../lib/utils';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { handleFirestoreError, OperationType } from '../lib/error-handler';
import Receipt from './Receipt';

const colors = [
  { name: 'صفر', class: 'bg-yellow-400', border: 'border-yellow-400', light: 'bg-yellow-50/50' },
  { name: 'حمر', class: 'bg-red-500', border: 'border-red-500', light: 'bg-red-50/50' },
  { name: 'زرق', class: 'bg-blue-500', border: 'border-blue-500', light: 'bg-blue-50/50' },
  { name: 'خضر', class: 'bg-green-500', border: 'border-green-500', light: 'bg-green-50/50' },
  { name: 'بيض', class: 'bg-white', border: 'border-slate-100', light: 'bg-white' }
];

export default function POS({ onBack }: { onBack?: () => void }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<SaleItem[]>([]);
  const [saleType, setSaleType] = useState<SaleType>('retail');
  const [selectedCustomer, setSelectedCustomer] = useState<string | null>(null);
  const [customerSearch, setCustomerSearch] = useState('');
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const [walkInCustomerName, setWalkInCustomerName] = useState('');
  const [walkInCustomerPhone, setWalkInCustomerPhone] = useState('');
  const [paymentType, setPaymentType] = useState<PaymentType>('cash');
  const [isProcessing, setIsProcessing] = useState(false);
  const [invoiceNumber, setInvoiceNumber] = useState(0);
  const [showCheckout, setShowCheckout] = useState(false);
  const [confirmModal, setConfirmModal] = useState<{
    title: string;
    message: string;
    onConfirm: () => void;
    type: 'danger' | 'warning' | 'info';
  } | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);
  const [lastSale, setLastSale] = useState<Partial<Sale> & { items: SaleItem[] } | null>(null);
  const [paidAmount, setPaidAmount] = useState<number>(0);
  const [discount, setDiscount] = useState<number>(0);
  const [discountType, setDiscountType] = useState<'amount' | 'percentage'>('amount');
  const [note, setNote] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('الكل');
  const [categories, setCategories] = useState<string[]>([
    'الكل', 'شكلاط', 'بيان', 'زنجلان', 'تونة', 'تمور', 'قطاني', 'حلويات', 'أجبان', 'الفواكه الجافة', 'مواد غذائية', 'برقوق', 'زريعة', 'التوابل', 'سلعة ميتة'
  ]);
  const [paidAmountInput, setPaidAmountInput] = useState('');
  const [discountInput, setDiscountInput] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [editingItem, setEditingItem] = useState<SaleItem | null>(null);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [activeMobileTab, setActiveMobileTab] = useState<'products' | 'cart'>('products');
  const [storeSettings, setStoreSettings] = useState<any>(null);
  const [searchMode, setSearchMode] = useState<'product' | 'customer'>('product');
  const [showScanner, setShowScanner] = useState(false);
  const [loyaltyApplied, setLoyaltyApplied] = useState(false);
  const [receiptWidth, setReceiptWidth] = useState<'80mm' | '58mm' | 'A4'>('80mm');
  const [viewStyle, setViewStyle] = useState<'classic' | 'modern' | 'split'>(
    () => (localStorage.getItem('pos_view_style') as 'classic' | 'modern' | 'split') || 'classic'
  );
  const [basketDensity, setBasketDensity] = useState<'comfortable' | 'compact'>(
    () => (localStorage.getItem('pos_basket_density') as 'comfortable' | 'compact') || 'comfortable'
  );
  const [speedMode, setSpeedMode] = useState<boolean>(
    () => localStorage.getItem('pos_speed_mode') === 'true'
  );
  const [gridHeight, setGridHeight] = useState<string>(
    () => localStorage.getItem('pos_grid_height') || 'h-36'
  );

  useEffect(() => {
    localStorage.setItem('pos_view_style', viewStyle);
  }, [viewStyle]);

  useEffect(() => {
    localStorage.setItem('pos_basket_density', basketDensity);
  }, [basketDensity]);

  useEffect(() => {
    localStorage.setItem('pos_speed_mode', String(speedMode));
  }, [speedMode]);

  useEffect(() => {
    localStorage.setItem('pos_grid_height', gridHeight);
  }, [gridHeight]);

  const searchRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const discountInputRef = useRef<HTMLInputElement>(null);
  const paidAmountInputRef = useRef<HTMLInputElement>(null);


  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (selectedCustomer) {
      const customer = customers.find(c => c.id === selectedCustomer);
      if (customer?.loyaltyDiscount && !loyaltyApplied) {
        setDiscount(customer.loyaltyDiscount);
        setDiscountType('percentage');
        setLoyaltyApplied(true);
        toast.success(`تطبق خصم الوفاء: ${customer.loyaltyDiscount}%`);
      }
    } else {
      setLoyaltyApplied(false);
    }
  }, [selectedCustomer, customers]);

  useEffect(() => {
    if (showScanner) {
      const scanner = new Html5QrcodeScanner(
        "reader",
        { fps: 10, qrbox: { width: 250, height: 250 } },
        /* verbose= */ false
      );
      scanner.render((decodedText) => {
        setSearch(decodedText);
        setShowScanner(false);
        scanner.clear();
        
        // Auto-add product if found
        const product = products.find(p => p.barcode === decodedText);
        if (product) {
          addToCart(product);
          toast.success(`تزاد: ${product.name}`);
        }
      }, (error) => {
        // console.warn(error);
      });

      return () => {
        scanner.clear();
      };
    }
  }, [showScanner, products]);
  useEffect(() => {
    const unsubProducts = onSnapshot(collection(db, 'products'), (snapshot) => {
      const productsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product));
      setProducts(productsData);
      localStorage.setItem('pos_products_cache', JSON.stringify(productsData));
    }, (error) => {
      const cached = localStorage.getItem('pos_products_cache');
      if (cached) {
        setProducts(JSON.parse(cached));
        toast.info('خدامين بالنسخة المخبية (Offline)');
      } else {
        handleFirestoreError(error, OperationType.LIST, 'products');
      }
    });

    const unsubCustomers = onSnapshot(collection(db, 'customers'), (snapshot) => {
      const customersData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Customer));
      setCustomers(customersData);
      localStorage.setItem('pos_customers_cache', JSON.stringify(customersData));
    }, (error) => {
      const cached = localStorage.getItem('pos_customers_cache');
      if (cached) {
        setCustomers(JSON.parse(cached));
      } else {
        handleFirestoreError(error, OperationType.LIST, 'customers');
      }
    });

    const unsubCategories = onSnapshot(collection(db, 'categories'), (snapshot) => {
      if (!snapshot.empty) {
        const names = snapshot.docs.map(doc => doc.data().name);
        setCategories(['الكل', ...new Set(names)]);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'categories');
    });

    const unsubSettings = onSnapshot(doc(db, 'settings', 'store'), (doc) => {
      if (doc.exists()) {
        setStoreSettings(doc.data());
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'settings/store');
    });

    const unsubDatabase = onSnapshot(doc(db, 'settings', 'database'), (doc) => {
      if (doc.exists()) {
        setSupabaseActive(doc.data().isActive);
      }
    });
    
    // Fetch last invoice number
    const fetchInvoiceNumber = async () => {
      try {
        const q = query(collection(db, 'sales'), orderBy('timestamp', 'desc'), limit(1));
        const snapshot = await getDocs(q);
        if (!snapshot.empty) {
          const lastInvoice = snapshot.docs[0].data().invoiceNumber;
          setInvoiceNumber(Number(lastInvoice) + 1);
        } else {
          setInvoiceNumber(1001); // Start from 1001 if no sales
        }
      } catch (error) {
        console.error("Error fetching invoice number:", error);
        setInvoiceNumber(Math.floor(Math.random() * 10000)); // Fallback
      }
    };
    fetchInvoiceNumber();

    return () => {
      unsubProducts();
      unsubCustomers();
      unsubCategories();
      unsubSettings();
    };
  }, []);

  useEffect(() => {
    if (showCheckout) {
      if (paymentType === 'credit') {
        setPaidAmount(0);
        setPaidAmountInput('0');
      } else {
        setPaidAmount(total);
        setPaidAmountInput(total.toString());
      }
      setDiscountInput(discount.toString());
      setTimeout(() => {
        paidAmountInputRef.current?.focus();
        paidAmountInputRef.current?.select();
      }, 100);
    }
  }, [showCheckout]);

  useEffect(() => {
    if (!showCheckout) {
      setPaidAmountInput('');
      setDiscountInput('');
      // Refocus search input when closing checkout
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [showCheckout]);

  // Focus search input on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Global key listener to focus search input if user starts typing
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      // Don't steal focus if we're in checkout, editing an item, or already in an input
      if (showCheckout || editingItem || confirmModal) return;
      
      const target = e.target as HTMLElement;
      const isInput = target.tagName === 'INPUT' || 
                      target.tagName === 'TEXTAREA' ||
                      target.isContentEditable;
      
      // Focus search input if user types alphanumeric keys and not in an input
      // This helps with barcode scanners that might start typing while focus is lost
      if (!isInput && /^[a-zA-Z0-9\u0600-\u06FF]$/.test(e.key)) {
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [showCheckout, editingItem, confirmModal]);

  const filteredProducts = products.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = selectedCategory === 'الكل' || p.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const suggestions = search.trim() === '' ? [] : (
    searchMode === 'product' 
      ? products.filter(p => 
          (p.name.toLowerCase().includes(search.toLowerCase()) || p.barcode?.includes(search)) &&
          (selectedCategory === 'الكل' || p.category === selectedCategory)
        )
      : customers.filter(c => 
          c.name.toLowerCase().includes(search.toLowerCase()) || c.phone?.includes(search)
        )
  );

  const updateItem = (index: number, updatedItem: SaleItem) => {
    const product = products.find(p => p.id === updatedItem.productId);
    const costPrice = product?.costPrice || 0;
    
    const discountVal = updatedItem.discountType === 'amount' 
      ? (updatedItem.discount || 0) 
      : (updatedItem.price * (updatedItem.discount || 0) / 100);
    const finalPrice = updatedItem.price - discountVal;
    
    const profitPerUnit = finalPrice - costPrice;
    
    const newCart = [...cart];
    newCart[index] = {
      ...updatedItem,
      profit: profitPerUnit * updatedItem.quantity
    };
    setCart(newCart);
  };

  const addToCart = (product: Product) => {
    const existing = cart.find(item => item.productId === product.id && item.type === saleType);
    const currentCartQty = existing ? existing.quantity : 0;
    
    if (product.stock <= currentCartQty) {
      toast.error(`الستوك ماسافيش! كاين غير ${product.stock} حبة فـ ${product.name}`);
      return;
    }

    let price = product.priceRetail;
    if (saleType === 'wholesale') price = product.priceWholesale;
    if (saleType === 'price3') price = product.price3 || product.priceWholesale;
    
    const costPrice = product.costPrice || 0;
    
    if (existing) {
      setCart(cart.map(item => 
        (item.productId === product.id && item.type === saleType)
          ? { ...item, quantity: item.quantity + 1, profit: (price - costPrice) * (item.quantity + 1) }
          : item
      ));
    } else {
      setCart([...cart, {
        productId: product.id!,
        name: product.name,
        quantity: 1,
        price: price,
        unit: product.unit,
        type: saleType,
        profit: price - costPrice,
        imageUrl: product.imageUrl || null,
        discount: 0,
        discountType: 'amount',
        note: ''
      }]);
    }

    if (speedMode) {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
    }
  };

  const updateQuantity = (productId: string, type: SaleType, delta: number) => {
    const product = products.find(p => p.id === productId);
    if (!product) return;

    setCart(cart.map(item => {
      if (item.productId === productId && item.type === type) {
        const newQty = Math.max(0.1, item.quantity + delta);
        
        if (newQty > product.stock) {
          toast.error(`الستوك ماسافيش! كاين غير ${product.stock} حبة فـ ${product.name}`);
          return item;
        }

        const discountVal = item.discountType === 'amount' 
          ? (item.discount || 0) 
          : (item.price * (item.discount || 0) / 100);
        const finalPrice = item.price - discountVal;
        const profitPerUnit = finalPrice - (product?.costPrice || 0);
        return { ...item, quantity: newQty, profit: profitPerUnit * newQty };
      }
      return item;
    }).filter(item => item.quantity > 0));
  };

  const subtotal = cart.reduce((sum, item) => {
    const discountVal = item.discountType === 'amount' 
      ? (item.discount || 0) 
      : (item.price * (item.discount || 0) / 100);
    return sum + ((item.price - discountVal) * item.quantity);
  }, 0);
  const tax = subtotal * 0; // Assuming 0% tax for now as per video
  const discountValue = discountType === 'amount' ? discount : (subtotal * discount / 100);
  const total = subtotal + tax - discountValue;
  const totalProfit = cart.reduce((sum, item) => sum + item.profit, 0) - discountValue;

  // Refs for stable access in event listeners
  const stateRef = useRef({
    cart,
    showCheckout,
    confirmModal,
    editingItem,
    editingIndex,
    categories,
    saleType,
    paymentType,
    discount,
    paidAmount,
    selectedCustomer,
    invoiceNumber,
    subtotal,
    tax,
    discountValue,
    total,
    note,
    customers,
    showSuccess
  });

  useEffect(() => {
    if (!showCheckout) {
      setCustomerSearch('');
      setShowCustomerDropdown(false);
    }
  }, [showCheckout]);

  useEffect(() => {
    stateRef.current = {
      cart,
      showCheckout,
      confirmModal,
      editingItem,
      editingIndex,
      categories,
      saleType,
      paymentType,
      discount,
      paidAmount,
      selectedCustomer,
      invoiceNumber,
      subtotal,
      tax,
      discountValue,
      total,
      note,
      customers,
      showSuccess
    };
  }, [cart, showCheckout, confirmModal, editingItem, editingIndex, categories, saleType, paymentType, discount, paidAmount, selectedCustomer, invoiceNumber, subtotal, tax, discountValue, total, note, customers, showSuccess]);

  useEffect(() => {
    inputRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      const { 
        showCheckout, 
        showSuccess, 
        editingItem, 
        editingIndex, 
        cart, 
        categories, 
        saleType, 
        paymentType,
        confirmModal,
        total
      } = stateRef.current;

      // Handle modals first to prevent shortcuts from firing
      if (confirmModal) {
        if (e.key === 'Escape') {
          setConfirmModal(null);
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          confirmModal.onConfirm();
          setConfirmModal(null);
        }
        return;
      }

      if (showSuccess) {
        if (e.key === 'Escape' || e.key === 'Enter') {
          setShowSuccess(false);
        }
        return;
      }

      if (editingItem) {
        if (e.key === 'Escape') {
          setEditingItem(null);
          setEditingIndex(null);
        }
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          updateItem(editingIndex!, editingItem);
          setEditingItem(null);
          setEditingIndex(null);
        }
        return;
      }

      // Barcode Scanner Support: If not in a modal, ensure search input is focused
      if (!showCheckout) {
        if (document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
          inputRef.current?.focus();
        }
      }

      if (e.key === 'F2') {
        e.preventDefault();
        inputRef.current?.focus();
      }
      if (e.key === 'F4') {
        e.preventDefault();
        if (cart.length > 0) setShowCheckout(true);
      }
      if (e.key === 'F8') {
        e.preventDefault();
        if (cart.length > 0) {
          setConfirmModal({
            title: 'إلغاء البيعة',
            message: 'واش متأكد بغيتي تلغي هاد البيعة وتمسح السلة؟',
            type: 'danger',
            onConfirm: () => setCart([])
          });
        }
      }
      if (e.key === 'Escape') {
        setShowCheckout(false);
      }
      if (e.altKey && !isNaN(parseInt(e.key))) {
        const index = parseInt(e.key) - 1;
        if (index >= 0 && index < categories.length) {
          e.preventDefault();
          setSelectedCategory(categories[index]);
        }
      }
      if (e.altKey && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        setSaleType('retail');
      }
      if (e.altKey && e.key.toLowerCase() === 'w') {
        e.preventDefault();
        setSaleType('wholesale');
      }
      if (e.altKey && e.key === '3') {
        e.preventDefault();
        setSaleType('price3');
      }
      if (showCheckout) {
        if (e.altKey && e.key.toLowerCase() === 'c') {
          e.preventDefault();
          setPaymentType('cash');
          setPaidAmount(total);
          setPaidAmountInput(total.toString());
        }
        if (e.altKey && e.key.toLowerCase() === 'd') {
          e.preventDefault();
          setPaymentType('credit');
          setPaidAmount(0);
          setPaidAmountInput('0');
        }
        if (e.altKey && e.key.toLowerCase() === 'b') {
          e.preventDefault();
          setPaymentType('card');
          setPaidAmount(total);
          setPaidAmountInput(total.toString());
        }
        if (e.altKey && e.key.toLowerCase() === 's') {
          e.preventDefault();
          handleCheckout();
        }
        if (e.altKey && e.key.toLowerCase() === 'x') {
          e.preventDefault();
          discountInputRef.current?.focus();
        }
        if (e.altKey && e.key.toLowerCase() === 'p') {
          e.preventDefault();
          paidAmountInputRef.current?.focus();
        }
      }
    };
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA' ||
        document.activeElement?.tagName === 'SELECT'
      ) {
        return;
      }

      if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
        inputRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keydown', handleGlobalKeyDown);
    };
  }, []);

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    
    // Check if box is open
    try {
      const { supabase, getTenantId } = await import('../lib/supabaseClient');
      const { data: openBox } = await supabase
        .from('box_sessions')
        .select('id')
        .eq('tenant_id', getTenantId())
        .eq('status', 'open')
        .maybeSingle();
      
      if (!openBox) {
        const proceed = window.confirm('⚠️ الصندوق مسدود! هل تريد المتابعة في البيع بدون فتح الصندوق؟');
        if (!proceed) return;
      }
    } catch(e) { /* ignore */ }

    // Check for items below cost price
    for (const item of cart) {
      const product = products.find(p => p.id === item.productId);
      const costPrice = product?.costPrice || 0;
      const discountVal = item.discountType === 'amount' 
        ? (item.discount || 0) 
        : (item.price * (item.discount || 0) / 100);
      const finalPrice = item.price - discountVal;

      if (finalPrice < costPrice) {
        toast.error(`السلعة "${item.name}" كتباع بقل من ثمن الشرا (${costPrice} DH). عافاك عدل الثمن.`);
        return;
      }
    }

    if (paymentType === 'credit' && !selectedCustomer) {
      alert('عافاك ختار الكليان باش دير الكريدي');
      return;
    }
    
    let message = `واش متأكد بغيتي تكمل هاد البيعة بـ ${total.toFixed(2)} DH؟`;
    if (selectedCustomer) {
      const customer = customers.find(c => c.id === selectedCustomer);
      if (customer) {
        message += `\n\nالكليان: ${customer.name}\nالكريدي القديم: ${customer.balance} DH`;
        if (paymentType === 'credit') {
          const newCredit = total - paidAmount;
          if (newCredit > 0) {
            message += `\nالكريدي الجديد غيولي: ${(customer.balance + newCredit).toFixed(2)} DH`;
          }
        }
      }
    }

    setConfirmModal({
      title: 'أكد البيعة',
      message,
      type: 'warning',
      onConfirm: processCheckout
    });
  };

  const processCheckout = async () => {
    if (isProcessing || cart.length === 0) return;
    if (paymentType === 'credit' && !selectedCustomer) {
      alert('عافاك ختار الكليان باش دير الكريدي');
      return;
    }

    setIsProcessing(true);
    setConfirmModal(null);
    try {
      const customer = customers.find(c => c.id === selectedCustomer);
      let dueDate = null;
      if (paymentType === 'credit' && customer?.creditPeriodDays) {
        const date = new Date();
        date.setDate(date.getDate() + customer.creditPeriodDays);
        dueDate = date;
      }

      const saleRef = doc(collection(db, 'sales'));
      
      const saleData = {
        invoiceNumber: invoiceNumber || 0,
        timestamp: serverTimestamp(),
        customerId: selectedCustomer || null,
        customerName: customer?.name || (walkInCustomerName || 'كليان كاش'),
        customerPhone: customer?.phone || walkInCustomerPhone || '',
        items: cart.map(item => ({
          productId: item.productId || '',
          name: item.name || '',
          quantity: item.quantity || 0,
          price: item.price || 0,
          type: item.type || 'retail',
          profit: item.profit || 0,
          imageUrl: item.imageUrl || null,
          discount: item.discount || 0,
          discountType: item.discountType || 'amount',
          note: item.note || ''
        })),
        subtotal: subtotal || 0,
        tax: tax || 0,
        discount: discountValue || 0,
        discountValue: discountValue || 0,
        discountRaw: discount || 0,
        discountType: discountType || 'amount',
        total: total || 0,
        paid: paidAmount || 0,
        change: Math.max(0, (paidAmount || 0) - (total || 0)),
        paymentType: paymentType || 'cash',
        profit: totalProfit || 0,
        note: note || '',
        dueDate: dueDate || null
      };

      await runTransaction(db, async (transaction) => {
        // 1. Read all product docs
        const productRefs = cart.map(item => doc(db, 'products', item.productId));
        const productDocs = await Promise.all(productRefs.map(ref => transaction.get(ref)));
        
        const updatedBatchesMap: { [productId: string]: ProductBatch[] } = {};
        const saleItemsWithProfit: any[] = [];

        // 2. Check stock availability and calculate FIFO profit
        for (let i = 0; i < cart.length; i++) {
          const item = cart[i];
          const productDoc = productDocs[i];
          if (!productDoc.exists()) {
            throw new Error(`المنتوج "${item.name}" ماكاينش فالسيرفور.`);
          }
          
          const productData = productDoc.data() as Product;
          const currentStock = productData.stock || 0;
          
          if (currentStock < item.quantity) {
            throw new Error(`الستوك ديال "${item.name}" ماسافيش. كاين غير ${currentStock} حبة.`);
          }

          // FIFO Logic
          let remainingToDeduct = item.quantity;
          let itemTotalCost = 0;
          
          // Get batches or create a default one if none exist (migration)
          let batches = [...(productData.batches || [])];
          if (batches.length === 0 && currentStock > 0) {
            batches.push({
              id: 'initial-batch',
              quantity: currentStock,
              costPrice: productData.costPrice || 0,
              receivedDate: (productData as any).createdAt || serverTimestamp(),
            });
          }

          // Sort batches by receivedDate (FIFO)
          batches.sort((a, b) => {
            const dateA = a.receivedDate?.seconds || 0;
            const dateB = b.receivedDate?.seconds || 0;
            return dateA - dateB;
          });

          const newBatches: ProductBatch[] = [];
          for (const batch of batches) {
            if (remainingToDeduct <= 0) {
              newBatches.push(batch);
              continue;
            }

            if (batch.quantity <= remainingToDeduct) {
              // Use entire batch
              itemTotalCost += batch.quantity * batch.costPrice;
              remainingToDeduct -= batch.quantity;
              // Batch is exhausted, don't add to newBatches
            } else {
              // Use part of batch
              itemTotalCost += remainingToDeduct * batch.costPrice;
              newBatches.push({
                ...batch,
                quantity: batch.quantity - remainingToDeduct
              });
              remainingToDeduct = 0;
            }
          }

          if (remainingToDeduct > 0) {
            // This shouldn't happen if currentStock >= item.quantity, 
            // but just in case batches are out of sync with total stock
            itemTotalCost += remainingToDeduct * (productData.costPrice || 0);
          }

          const discountVal = item.discountType === 'amount' 
            ? (item.discount || 0) 
            : (item.price * (item.discount || 0) / 100);
          const finalPrice = item.price - discountVal;
          const itemTotalRevenue = finalPrice * item.quantity;
          const itemProfit = itemTotalRevenue - itemTotalCost;

          saleItemsWithProfit.push({
            ...item,
            profit: itemProfit,
            costPrice: itemTotalCost / item.quantity // Average cost for this sale item
          });

          updatedBatchesMap[item.productId] = newBatches;
        }

        // 3. Perform writes
        const finalSaleData = {
          ...saleData,
          items: saleItemsWithProfit,
          profit: saleItemsWithProfit.reduce((sum, item) => sum + item.profit, 0)
        };

        transaction.set(saleRef, finalSaleData);

        for (let i = 0; i < cart.length; i++) {
          const productId = cart[i].productId;
          transaction.update(productRefs[i], {
            stock: increment(-cart[i].quantity),
            batches: updatedBatchesMap[productId] as any
          });
        }

        if (paymentType === 'credit' && selectedCustomer) {
          const customerRef = doc(db, 'customers', selectedCustomer);
          const remainingAmount = total - (paidAmount || 0);
          transaction.update(customerRef, {
            balance: increment(remainingAmount)
          });
          
          const transactionRef = doc(collection(db, 'transactions'));
          transaction.set(transactionRef, {
            timestamp: serverTimestamp(),
            customerId: selectedCustomer || null,
            amount: remainingAmount,
            type: 'credit',
            note: `فاتورة نمرة: ${invoiceNumber}${dueDate ? ` - غيخلص فـ: ${format(dueDate, 'yyyy-MM-dd')}` : ''}`
          });
        }
      });

      // Supabase sync handled by db.ts automatically

      // Set last sale for printing (convert serverTimestamp to current date for immediate display)
      setLastSale({
        ...saleData,
        id: saleRef.id,
        timestamp: { toDate: () => new Date() }
      });

      setCart([]);
      setSelectedCustomer(null);
      setShowCheckout(false);
      setShowSuccess(true);
      setPaidAmount(0);
      setDiscount(0);
      setNote('');
      setInvoiceNumber(prev => prev + 1);
    } catch (error) {
      if (error instanceof Error && error.message.includes('الستوك')) {
        toast.error(error.message);
      } else {
        handleFirestoreError(error, OperationType.WRITE, 'sales');
      }
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="h-full flex flex-col bg-slate-100" dir="rtl">
      {/* Desktop Top Bar - Hidden on Mobile */}
      <div className="hidden lg:block bg-white border-b border-slate-200 shadow-sm z-20">
        <div className="px-6 py-3 flex items-center justify-between gap-6">
          {/* Brand/Logo & Invoice Info */}
          <div className="flex items-center gap-6">
             <div className="flex flex-col">
                <span className="text-xs font-black text-indigo-600 uppercase tracking-widest">Dily POS</span>
                <div className="flex items-center gap-2">
                   <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
                   <span className="text-[10px] font-bold text-slate-400">نظام البيع مباشر</span>
                </div>
             </div>
             
             <div className="h-8 w-px bg-slate-200"></div>

             <div className="flex items-center gap-4">
                <div className="flex flex-col">
                   <span className="text-[9px] font-black text-slate-400 uppercase tracking-tighter leading-none mb-1">نمرة الفاتورة</span>
                   <span className="text-lg font-black text-slate-800 leading-none">{invoiceNumber}</span>
                </div>
                <div className="flex flex-col">
                   <span className="text-[9px] font-black text-slate-400 uppercase tracking-tighter leading-none mb-1">لادات</span>
                   <span className="text-sm font-black text-slate-800 leading-none">{format(new Date(), 'yyyy-MM-dd')}</span>
                </div>
             </div>
          </div>

          {/* Search & Action Bar */}
          <div className="flex-1 flex items-center gap-3" ref={searchRef}>
             {/* Search Mode Toggle */}
             <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200">
                <button 
                  onClick={() => setSearchMode('product')}
                  className={cn(
                    "px-4 py-2 rounded-lg text-xs font-black transition-all flex items-center gap-2",
                    searchMode === 'product' ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
                  )}
                >
                   <ShoppingCart className="w-4 h-4" />
                   سلعة
                </button>
                <button 
                  onClick={() => setSearchMode('customer')}
                  className={cn(
                    "px-4 py-2 rounded-lg text-xs font-black transition-all flex items-center gap-2",
                    searchMode === 'customer' ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
                  )}
                >
                   <User className="w-4 h-4" />
                   كليان
                </button>
             </div>

             {/* Main Search Input */}
             <div className="flex-1 relative">
                <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5 pointer-events-none" />
                <input
                  ref={inputRef}
                  type="text"
                  placeholder={searchMode === 'product' ? "قلب على شي سلعة أو بـ الباركود..." : "قلب على كليان بـ السمية أو التلفون..."}
                  className="w-full pr-12 pl-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all outline-none font-black text-slate-700 shadow-inner"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setShowSuggestions(true);
                    setSelectedIndex(-1);
                  }}
                  onFocus={() => setShowSuggestions(true)}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      setSelectedIndex(prev => Math.min(prev + 1, suggestions.slice(0, 10).length - 1));
                    } else if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      setSelectedIndex(prev => Math.max(prev - 1, 0));
                    } else if (e.key === 'Enter') {
                      e.preventDefault();
                      const searchTerm = search.trim();
                      if (!searchTerm) return;

                      if (searchMode === 'product') {
                        const exactBarcodeMatch = products.find(p => p.barcode === searchTerm);
                        if (exactBarcodeMatch) {
                          addToCart(exactBarcodeMatch);
                          setSearch('');
                          setShowSuggestions(false);
                          setSelectedIndex(-1);
                          toast.success(`تزاد ${exactBarcodeMatch.name}`);
                        } else {
                          const product = selectedIndex >= 0 ? suggestions[selectedIndex] : (suggestions.length === 1 ? suggestions[0] : null);
                          if (product) {
                            addToCart(product);
                            setSearch('');
                            setShowSuggestions(false);
                            setSelectedIndex(-1);
                          } else {
                            toast.error('مالقينا حتى سلعة بهاد الباركود');
                          }
                        }
                      } else {
                        const customer = selectedIndex >= 0 ? suggestions[selectedIndex] : (suggestions.length === 1 ? suggestions[0] : null);
                        if (customer) {
                          setSelectedCustomer(customer.id);
                          if (customer.sellingPriceType) {
                            setSaleType(customer.sellingPriceType as SaleType);
                          }
                          setSearch('');
                          setShowSuggestions(false);
                          setSelectedIndex(-1);
                          toast.success(`تختار الكليان: ${customer.name}`);
                        } else {
                          toast.error('مالقينا حتى كليان بهاد السمية');
                        }
                      }
                      inputRef.current?.focus();
                    } else if (e.key === 'Escape') {
                      setShowSuggestions(false);
                    }
                  }}
                />
                
                {/* Extra Actions in Search Bar */}
                <div className="absolute left-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                   {search && (
                     <button onClick={() => setSearch('')} className="p-2 text-slate-300 hover:text-slate-500"><X className="w-5 h-5" /></button>
                   )}
                   <button 
                     onClick={() => setShowScanner(true)}
                     className="p-2 bg-indigo-50 text-indigo-600 rounded-lg hover:bg-indigo-100 transition-colors"
                     title="Barcode Scanner"
                   >
                     <Camera className="w-5 h-5" />
                   </button>
                </div>
             </div>
          </div>

          {/* Right Controls: Compact View */}
          <div className="flex items-center gap-2">
             <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200">
                  <button
                    onClick={() => setViewStyle('classic')}
                    className={cn(
                      "p-1.5 rounded-md transition-all",
                      viewStyle === 'classic' ? "bg-white text-indigo-600 shadow-sm" : "text-slate-400 hover:text-slate-600"
                    )}
                    title="Classic View"
                  >
                    <LayoutGrid className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setViewStyle('modern')}
                    className={cn(
                      "p-1.5 rounded-md transition-all",
                      viewStyle === 'modern' ? "bg-white text-indigo-600 shadow-sm" : "text-slate-400 hover:text-slate-600"
                    )}
                    title="Modern View"
                  >
                    <ImageIcon className="w-4 h-4" />
                  </button>
             </div>

             <div className="h-8 w-px bg-slate-200"></div>

             <button 
               onClick={() => {
                 setSearchMode('customer');
                 inputRef.current?.focus();
               }}
               className={cn(
                 "flex items-center gap-2 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg hover:border-indigo-300 transition-all",
                 selectedCustomer ? "bg-indigo-50 border-indigo-200 text-indigo-700" : "text-slate-500"
               )}
             >
                <User className="w-4 h-4" />
                <span className="text-[10px] font-black truncate max-w-[100px]">
                   {selectedCustomer ? customers.find(c => c.id === selectedCustomer)?.name : 'كليان كاش'}
                </span>
             </button>
          </div>
        </div>

        {/* Suggestions Dropdown Desktop */}
        {showSuggestions && search.trim() !== '' && (
          <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden z-[100] animate-in fade-in slide-in-from-top-2 duration-200 mx-auto max-w-xl">
            <div className="max-h-80 overflow-y-auto">
              {suggestions.length > 0 ? (
                suggestions.slice(0, 10).map((item, index) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      if (searchMode === 'product') {
                        addToCart(item);
                      } else {
                        setSelectedCustomer(item.id);
                        if (item.sellingPriceType) {
                          setSaleType(item.sellingPriceType as SaleType);
                        }
                        toast.success(`تختار الكليان: ${item.name}`);
                      }
                      setSearch('');
                      setShowSuggestions(false);
                      setSelectedIndex(-1);
                    }}
                    onMouseEnter={() => setSelectedIndex(index)}
                    className={cn(
                      "w-full p-4 flex items-center justify-between transition-colors border-b border-slate-50 last:border-0 text-right",
                      selectedIndex === index ? "bg-indigo-50" : "hover:bg-slate-50"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center text-slate-400">
                        {searchMode === 'product' ? <ShoppingCart className="w-5 h-5" /> : <User className="w-5 h-5" />}
                      </div>
                      <div>
                        <div className="font-black text-slate-800 text-sm">{item.name}</div>
                        <div className="text-[10px] font-bold text-slate-400 uppercase">
                          {searchMode === 'product' ? item.category : (item.phone || 'بلا نمرة')}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col items-end">
                      {searchMode === 'product' ? (
                        <div className="text-indigo-600 font-black">
                          {saleType === 'retail' ? item.priceRetail : item.priceWholesale}
                          <span className="text-[10px] mr-1">DH</span>
                        </div>
                      ) : (
                        <div className="text-rose-600 font-black">
                          {item.balance}
                          <span className="text-[10px] mr-1">DH</span>
                        </div>
                      )}
                    </div>
                  </button>
                ))
              ) : (
                <div className="p-8 text-center text-slate-400 italic">
                  ما لقينا والو بـ "{search}"
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Mobile Header - Matches Video */}
      <div className="lg:hidden bg-white border-b border-slate-200 shadow-sm z-20">
        <div className="flex items-center justify-between p-3 border-b border-slate-100">
          <button 
            onClick={() => {
              if (activeMobileTab === 'cart') {
                setActiveMobileTab('products');
              } else if (onBack) {
                onBack();
              } else {
                window.history.back();
              }
            }}
            className="p-2 hover:bg-slate-100 rounded-xl text-slate-600"
          >
            <ArrowLeft className="w-6 h-6" />
          </button>
          <h1 className="text-lg font-black text-slate-800">البيع</h1>
          <button className="p-2 hover:bg-slate-100 rounded-xl flex flex-col gap-1">
            <div className="w-5 h-0.5 bg-slate-600 rounded-full"></div>
            <div className="w-5 h-0.5 bg-slate-600 rounded-full"></div>
            <div className="w-5 h-0.5 bg-slate-600 rounded-full"></div>
          </button>
        </div>
        
        <div className="p-2 space-y-2">
          <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 px-1">
            <div className="flex items-center gap-1">
              <span>نمرة الفاتورة:</span>
              <span className="text-slate-800 font-black">{invoiceNumber}</span>
            </div>
            <div className="flex items-center gap-1">
              <span>لادات:</span>
              <span className="text-slate-800 font-black">{format(new Date(), 'yyyy-MM-dd')}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex-1 relative">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
              <input
                type="text"
                placeholder={searchMode === 'product' ? "قلب على السلعة..." : "قلب على الكليان..."}
                className="w-full pr-9 pl-20 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setShowSuggestions(true);
                }}
              />
              <div className="absolute left-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                <button 
                  onClick={() => setSpeedMode(!speedMode)}
                  className={cn(
                    "p-1 rounded-md transition-all",
                    speedMode ? "bg-emerald-100 text-emerald-600" : "text-slate-300"
                  )}
                  title="وضع السرعة"
                >
                  <Zap className={cn("w-4 h-4", speedMode && "animate-pulse fill-emerald-500")} />
                </button>
                <button 
                  onClick={() => {
                    setSearchMode(prev => prev === 'product' ? 'customer' : 'product');
                    setSearch('');
                  }}
                  className={cn(
                    "p-1 rounded-md transition-all",
                    searchMode === 'customer' ? "bg-primary text-primary-foreground shadow-lg" : "text-slate-400"
                  )}
                >
                  <User className="w-4 h-4" />
                </button>
              </div>
            </div>
            <button 
              onClick={() => setShowCheckout(true)}
              className="bg-primary text-primary-foreground p-2 rounded-lg shadow-sm flex items-center gap-1"
            >
              <User className="w-4 h-4" />
              <span className="text-[10px] font-black truncate max-w-[60px]">
                {selectedCustomer ? customers.find(c => c.id === selectedCustomer)?.name.split(' ')[0] : 'كاش'}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Suggestions Dropdown */}
        {showSuggestions && search.trim() !== '' && (
          <div className="lg:hidden absolute top-[140px] left-2 right-2 bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden z-[100] animate-in fade-in slide-in-from-top-2 duration-200">
            <div className="max-h-80 overflow-y-auto">
              {suggestions.length > 0 ? (
                suggestions.slice(0, 10).map((item, index) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      if (searchMode === 'product') {
                        addToCart(item);
                      } else {
                        setSelectedCustomer(item.id);
                        if (item.sellingPriceType) {
                          setSaleType(item.sellingPriceType as SaleType);
                        }
                        toast.success(`تختار الكليان: ${item.name}`);
                      }
                      setSearch('');
                      setShowSuggestions(false);
                      setSelectedIndex(-1);
                    }}
                    onMouseEnter={() => setSelectedIndex(index)}
                    className={cn(
                      "w-full p-4 flex items-center justify-between transition-colors border-b border-slate-50 last:border-0 text-right",
                      selectedIndex === index ? "bg-indigo-50" : "hover:bg-slate-50"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center text-slate-400">
                        {searchMode === 'product' ? <ShoppingCart className="w-5 h-5" /> : <User className="w-5 h-5" />}
                      </div>
                      <div>
                        <div className="font-black text-slate-800 text-sm">{item.name}</div>
                        <div className="text-[10px] font-bold text-slate-400 uppercase">
                          {searchMode === 'product' ? item.category : (item.phone || 'بلا نمرة')}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col items-end">
                      {searchMode === 'product' ? (
                        <div className="text-indigo-600 font-black">
                          {item.priceRetail}
                          <span className="text-[10px] mr-1">DH</span>
                        </div>
                      ) : (
                        <div className="text-rose-600 font-black">
                          {item.balance}
                          <span className="text-[10px] mr-1">DH</span>
                        </div>
                      )}
                    </div>
                  </button>
                ))
              ) : (
                <div className="p-8 text-center text-slate-400 italic">
                  ما لقينا والو بـ "{search}"
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Main Interface Content Area */}
      <div className="flex-1 flex overflow-hidden">
          {/* A. LEFT ACTION SIDEBAR (Slim Menu) */}
          {viewStyle === 'classic' && (
            <div className="w-[85px] bg-slate-900 flex flex-col border-r border-white/5 p-1 gap-3 z-20">
               <button onClick={() => setConfirmModal({ title: 'فاتورة جديدة', message: 'واش بغيت تمسح كولشي وتبدا من جديد؟', type: 'warning', onConfirm: () => setCart([]) })} className="w-full flex flex-col items-center justify-center p-2 rounded-xl bg-indigo-600/20 hover:bg-indigo-600 text-indigo-400 hover:text-white transition-all shadow-sm">
                  <Plus className="w-5 h-5 mb-1" />
                  <span className="text-[9px] font-black uppercase">جديد</span>
               </button>
               <button onClick={() => setViewStyle('modern')} className="w-full flex flex-col items-center justify-center p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 transition-all border border-white/5">
                  <LayoutGrid className="w-5 h-5 mb-1" />
                  <span className="text-[9px] font-black uppercase tracking-tight">مودرن</span>
               </button>
               <div className="flex-1" />
               <button onClick={() => setCart([])} className="w-full flex flex-col items-center justify-center p-2 rounded-xl bg-rose-900/30 hover:bg-rose-600 text-rose-500 hover:text-white transition-all">
                  <Trash2 className="w-5 h-5 mb-1" />
                  <span className="text-[9px] font-black uppercase tracking-tighter">إلغاء</span>
               </button>
               <button onClick={() => setShowCheckout(true)} className="w-full h-20 flex flex-col items-center justify-center p-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg transition-all animate-pulse-slow">
                  <Banknote className="w-8 h-8 mb-1" />
                  <span className="text-[10px] font-black uppercase">خلاص</span>
               </button>
            </div>
          )}

          {/* B. CENTER AREA (Invoice Table TOP + Products Grid BOTTOM) */}
          <div className={cn("flex-1 flex overflow-hidden bg-slate-100", viewStyle === 'split' ? "flex-row-reverse" : "flex-col")}>
             
             {/* Center Top: The Invoice Table (Reference Image Match) */}
             <div className={cn("flex flex-col bg-white overflow-hidden transition-all", (viewStyle === 'classic' || viewStyle === 'split') ? "flex" : "hidden", viewStyle === 'split' ? "w-[480px] border-l border-slate-200" : "flex-1")}>
                
                {/* 1. COMPACT TABLE HEADER STATS */}
                <div className="bg-slate-900 text-white p-1.5 flex items-center justify-between border-b border-white/10">
                   <div className="flex items-center gap-4">
                      <div className="flex flex-col">
                         <span className="text-[9px] font-black text-indigo-400 uppercase leading-none mb-1">السلع</span>
                         <span className="text-xl font-black leading-none">{cart.length}</span>
                      </div>
                      <div className="h-8 w-px bg-white/10"></div>
                      <div className="flex flex-col">
                         <span className="text-[9px] font-black text-rose-400 uppercase leading-none mb-1">المجموع النهائي</span>
                         <div className="flex items-baseline gap-1">
                            <span className="text-2xl font-black leading-none text-emerald-400">{(total || 0).toFixed(2)}</span>
                            <span className="text-[10px] font-bold opacity-50">DH</span>
                         </div>
                      </div>
                   </div>
                   <div className="flex items-center gap-2">
                      <div className="flex items-center bg-white/10 p-0.5 rounded-lg mr-2 border border-white/5">
                         <button 
                           onClick={() => setBasketDensity('compact')}
                           className={cn("px-2 py-1 rounded text-[8px] font-black transition-all", basketDensity === 'compact' ? "bg-white text-slate-900 shadow-sm" : "text-white/40 hover:text-white")}
                           title="عرض مكثف"
                         >
                            مكثف
                         </button>
                         <button 
                           onClick={() => setBasketDensity('comfortable')}
                           className={cn("px-2 py-1 rounded text-[8px] font-black transition-all", basketDensity === 'comfortable' ? "bg-white text-slate-900 shadow-sm" : "text-white/40 hover:text-white")}
                           title="عرض واسع"
                         >
                            واسع
                         </button>
                      </div>
                      <button onClick={() => setConfirmModal({ title: 'إلغاء الفاتورة', message: 'واش متيقن بغيتي تمسح كولشي؟', type: 'danger', onConfirm: () => setCart([]) })} className="px-3 py-1.5 bg-rose-500/20 text-rose-500 rounded-lg text-[10px] font-black hover:bg-rose-500 hover:text-white transition-all uppercase">إلغاء</button>
                      <button onClick={() => setShowCheckout(true)} className="px-5 py-1.5 bg-emerald-600 text-white rounded-lg text-[10px] font-black hover:bg-emerald-500 shadow-lg shadow-emerald-900/20 transition-all uppercase">تأكيد البيع</button>
                   </div>
                </div>

                {/* 2. THE GRID TABLE (High density) */}
                <div className="flex-1 overflow-y-auto m-1 rounded-2xl border border-slate-100 bg-white shadow-inner scrollbar-thin scrollbar-thumb-slate-200">
                   <table className={cn("w-full border-separate px-2 text-right select-none", basketDensity === 'compact' ? "border-spacing-y-1" : "border-spacing-y-2")}>
                      <thead className="sticky top-0 bg-slate-50/90 backdrop-blur-sm z-10">
                         <tr className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                            <th className="p-3 w-32 text-center">المجموع</th>
                            <th className="p-3 w-20 text-center">الثمن</th>
                            <th className="p-3 w-36 text-center font-black">الكمية</th>
                            <th className="p-3 pr-6 font-black text-right">السلعة</th>
                            <th className="p-3 w-10"></th>
                          </tr>
                       </thead>
                       <tbody className="">
                          {cart.map((item, index) => (
                            <tr 
                              key={`${item.productId}-${item.id}-${index}`}
                              onClick={() => { setEditingItem(item); setEditingIndex(index); }}
                              className={cn(
                                "font-black cursor-pointer transition-all hover:translate-y-[-0.5px] group",
                                basketDensity === 'compact' ? "h-10 text-[11px]" : "h-14 text-sm"
                              )}
                            >
                               <td className={cn(
                                  "p-1 text-center bg-white border-y border-r border-slate-100 rounded-r-2xl shadow-sm group-hover:border-indigo-100 transition-all",
                                  basketDensity === 'compact' ? "px-2" : "px-4"
                               )}>
                                  <div className={cn(
                                     "bg-indigo-600 text-white rounded-xl font-mono font-black shadow-md shadow-indigo-200 inline-block",
                                     basketDensity === 'compact' ? "py-1 px-2 text-[11px] min-w-[60px]" : "py-1.5 px-3 text-sm min-w-[80px]"
                                  )}>
                                     {( (item.price - (item.discount || 0)) * item.quantity).toFixed(0)}
                                     <span className="text-[8px] ml-1 opacity-70">DH</span>
                                  </div>
                               </td>
                               <td className="p-1 text-center text-slate-500 font-mono italic bg-white border-y border-slate-100 shadow-sm group-hover:border-indigo-100 transition-all">{item.price.toFixed(0)}</td>
                               <td className="p-1 text-center bg-white border-y border-slate-100 shadow-sm group-hover:border-indigo-100 transition-all" onClick={(e) => e.stopPropagation()}>
                                  <div className={cn(
                                     "flex items-center justify-center bg-slate-100 p-1 rounded-xl border border-slate-200 shadow-inner mx-auto",
                                     basketDensity === 'compact' ? "gap-1 max-w-[100px]" : "gap-2 max-w-[130px]"
                                  )}>
                                     <button 
                                       onClick={() => {
                                         if (item.quantity > 1) {
                                           updateItem(index, { ...item, quantity: item.quantity - 1 });
                                         }
                                       }}
                                       className={cn(
                                         "flex items-center justify-center bg-white text-rose-500 rounded-lg shadow-sm border border-slate-200 hover:bg-rose-500 hover:text-white transition-all active:scale-90",
                                         basketDensity === 'compact' ? "w-6 h-6" : "w-8 h-8"
                                       )}
                                     >
                                        <Minus className={basketDensity === 'compact' ? "w-2.5 h-2.5" : "w-3.5 h-3.5"} />
                                     </button>
                                     <input
                                       type="number"
                                       min="1"
                                       value={item.quantity}
                                       onChange={(e) => {
                                         const val = parseInt(e.target.value);
                                         if (!isNaN(val) && val >= 1) {
                                           const product = products.find(p => p.id === item.productId);
                                           if (product && val <= product.stock) {
                                             updateItem(index, { ...item, quantity: val });
                                           }
                                         }
                                       }}
                                       onClick={(e) => e.stopPropagation()}
                                       className={cn(
                                         "text-center font-black text-slate-900 font-mono bg-transparent border-none outline-none",
                                         basketDensity === 'compact' ? "w-8 text-xs" : "w-12 text-lg"
                                       )}
                                     />
                                     <button 
                                       onClick={() => {
                                         const product = products.find(p => p.id === item.productId);
                                         if (product && item.quantity < product.stock) {
                                            updateItem(index, { ...item, quantity: item.quantity + 1 });
                                         }
                                       }}
                                       className={cn(
                                         "flex items-center justify-center bg-indigo-600 text-white rounded-lg shadow-md hover:bg-indigo-500 transition-all active:scale-90",
                                         basketDensity === 'compact' ? "w-6 h-6" : "w-8 h-8"
                                       )}
                                     >
                                        <Plus className={basketDensity === 'compact' ? "w-2.5 h-2.5" : "w-3.5 h-3.5"} />
                                     </button>
                                  </div>
                               </td>
                               <td className="p-1 pr-6 text-right bg-white border-y border-slate-100 shadow-sm group-hover:border-indigo-100 transition-all">
                                  <div className="flex flex-col">
                                     <span className={cn(
                                        "font-black leading-tight text-slate-900 group-hover:text-indigo-600 transition-colors uppercase",
                                        basketDensity === 'compact' ? "text-[12px]" : "text-[14px]"
                                     )}>{item.name}</span>
                                     {basketDensity !== 'compact' && (
                                        <span className="text-[9px] font-bold text-slate-400 mt-0.5 opacity-60 uppercase">{item.category}</span>
                                     )}
                                  </div>
                               </td>
                               <td className="p-1 px-4 text-left bg-white border-y border-l border-slate-100 rounded-l-2xl shadow-sm group-hover:border-indigo-100 transition-all font-bold" onClick={(e) => e.stopPropagation()}>
                                  <button 
                                    onClick={() => setCart(cart.filter((_, i) => i !== index))}
                                    className={cn(
                                      "text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-all active:scale-90",
                                      basketDensity === 'compact' ? "p-1" : "p-2"
                                    )}
                                  >
                                     <Trash2 className={basketDensity === 'compact' ? "w-3.5 h-3.5" : "w-4.5 h-4.5"} />
                                  </button>
                               </td>
                            </tr>
                          ))}
                         {/* Minimal empty rows to maintain structure without wasting space */}
                         {Array.from({ length: Math.max(0, 5 - cart.length) }).map((_, i) => (
                            <tr key={`empty-${i}`} className="h-9 bg-white border-b border-slate-100 opacity-20">
                               <td className="border-l border-slate-200"></td>
                               <td className="border-l border-slate-200"></td>
                               <td className="border-l border-slate-200"></td>
                               <td className=""></td>
                            </tr>
                         ))}
                      </tbody>
                   </table>
                </div>
                {viewStyle === 'split' && (
                   <div className="bg-slate-900 text-white p-4 flex flex-col gap-4 border-t border-white/10 shadow-[0_-10px_30px_rgba(0,0,0,0.1)]">
                      <div className="flex justify-between items-end">
                         <div className="flex flex-col">
                            <span className="text-[10px] font-black text-indigo-400 uppercase tracking-widest leading-none mb-1.5 text-right">عدد السلع</span>
                            <span className="text-3xl font-black leading-none text-right">{cart.length}</span>
                         </div>
                         <div className="flex flex-col items-end">
                            <span className="text-[10px] font-black text-rose-400 uppercase tracking-widest leading-none mb-1.5 text-right">المجموع الإجمالي</span>
                            <div className="flex items-baseline gap-1.5">
                               <span className="text-5xl font-black text-emerald-400 leading-none">{(total || 0).toFixed(2)}</span>
                               <span className="text-sm font-bold opacity-50">DH</span>
                            </div>
                         </div>
                      </div>
                      <button onClick={() => setShowCheckout(true)} className="w-full py-5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl text-2xl font-black shadow-lg shadow-emerald-900/40 transition-all flex items-center justify-center gap-4 active:scale-95 group">
                         <Banknote className="w-8 h-8 group-hover:rotate-12 transition-transform" />
                         تأكيد البيع
                      </button>
                   </div>
                )}
             </div>

             {/* Center Bottom: Products Selection (Quick Select Area) */}
             <div className={cn(viewStyle === 'split' ? "flex-1" : gridHeight, "border-t border-slate-200 flex flex-col bg-white overflow-hidden shadow-[0_-4px_20px_-5px_rgba(0,0,0,0.05)] z-10 transition-all duration-300 ease-in-out")}>
                <div className="bg-slate-50/80 backdrop-blur-md px-4 py-2.5 flex items-center justify-between border-b border-slate-200/60 sticky top-0 z-20">
                   <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-200">
                         <LayoutGrid className="w-4 h-4" />
                      </div>
                      <div className="flex flex-col">
                         <div className="flex items-center gap-2">
                            <span className="text-[10px] font-black text-slate-900 uppercase tracking-tighter leading-none">إختيار السلع السريع</span>
                            <div className="flex items-center bg-white/50 border border-slate-100 rounded-lg p-0.5 ml-1">
                               <button 
                                 onClick={() => setGridHeight('h-24')}
                                 className={cn("px-1.5 py-0.5 rounded text-[8px] font-black transition-all", gridHeight === 'h-24' ? "bg-indigo-600 text-white shadow-sm" : "text-slate-400 hover:text-slate-600")}
                                 title="سلة كبيرة"
                               >
                                  كبيرة
                               </button>
                               <button 
                                 onClick={() => setGridHeight('h-44')}
                                 className={cn("px-1.5 py-0.5 rounded text-[8px] font-black transition-all", gridHeight === 'h-44' ? "bg-indigo-600 text-white shadow-sm" : "text-slate-400 hover:text-slate-600")}
                                 title="سلة وسط"
                               >
                                  وسط
                               </button>
                               <button 
                                 onClick={() => setGridHeight('h-72')}
                                 className={cn("px-1.5 py-0.5 rounded text-[8px] font-black transition-all", gridHeight === 'h-72' ? "bg-indigo-600 text-white shadow-sm" : "text-slate-400 hover:text-slate-600")}
                                 title="سلة صغيرة"
                               >
                                  صغيرة
                               </button>
                            </div>
                         </div>
                         <span className="text-[9px] font-bold text-indigo-500 mt-0.5">{selectedCategory}</span>
                      </div>
                   </div>
                   <div className="flex items-center gap-2">
                      {(viewStyle === 'modern' || viewStyle === 'split') && (
                         <div className="flex gap-1.5 overflow-x-auto no-scrollbar max-w-md bg-white/50 p-1 rounded-xl border border-slate-100">
                            {categories.map(cat => (
                              <button
                                key={cat}
                                onClick={() => setSelectedCategory(cat)}
                                className={cn(
                                  "px-3 py-1.5 rounded-lg text-[9px] font-black transition-all whitespace-nowrap",
                                  selectedCategory === cat 
                                    ? "bg-slate-900 text-white shadow-md shadow-slate-200" 
                                    : "bg-transparent text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                                )}
                              >
                                {cat}
                              </button>
                            ))}
                         </div>
                      )}
                      <div className="h-6 w-px bg-slate-200 mx-1"></div>
                      <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg">
                         <button onClick={() => setViewStyle('classic')} className={cn("p-1.5 rounded-md transition-all", viewStyle === 'classic' ? "bg-white text-indigo-600 shadow-sm" : "text-slate-400")}>
                            <FileText className="w-3.5 h-3.5" />
                         </button>
                         <button onClick={() => setViewStyle('split')} className={cn("p-1.5 rounded-md transition-all", viewStyle === 'split' ? "bg-white text-indigo-600 shadow-sm" : "text-slate-400")}>
                            <div className="flex gap-0.5">
                               <div className="w-1.5 h-3.5 bg-current rounded-sm opacity-50"></div>
                               <div className="w-3 h-3.5 bg-current rounded-sm"></div>
                            </div>
                         </button>
                         <button onClick={() => setViewStyle('modern')} className={cn("p-1.5 rounded-md transition-all", viewStyle === 'modern' ? "bg-white text-indigo-600 shadow-sm" : "text-slate-400")}>
                            <LayoutGrid className="w-3.5 h-3.5" />
                         </button>
                      </div>
                   </div>
                </div>

                <div className="flex-1 overflow-y-auto p-3 bg-white shadow-inner overflow-x-hidden scrollbar-thin scrollbar-thumb-slate-200">
                   <div className={cn(
                     "grid gap-2 pb-6",
                     viewStyle === 'classic' ? "grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10" : "grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4"
                   )}>
                      {filteredProducts.map(product => {
                         const colorObj = colors.find(c => c.name === product.displayColor) || colors[4];
                         const isWhite = colorObj.name === 'بيض';
                         
                         if (viewStyle === 'modern') {
                            return (
                              <motion.button
                                key={product.id}
                                whileHover={{ y: -5 }}
                                onClick={() => addToCart(product)}
                                className={cn(
                                  "bg-white p-4 rounded-[32px] border-2 flex flex-col justify-between h-52 text-right shadow-sm active:scale-95 transition-all overflow-hidden relative group",
                                  colorObj.border || 'border-slate-100 hover:border-indigo-500'
                                )}
                              >
                                 <div className="relative z-10 flex flex-col">
                                    <span className="text-[9px] font-black text-indigo-500 uppercase tracking-widest">{product.category}</span>
                                    <h4 className="font-black text-slate-800 text-sm mt-1 leading-tight line-clamp-2 h-8">{product.name}</h4>
                                 </div>
                                 <div className={cn("absolute inset-0 opacity-5 group-hover:opacity-10 transition-opacity", isWhite ? "hidden" : "block")}>
                                    {product.imageUrl && <img src={product.imageUrl} alt="" className="w-full h-full object-cover" />}
                                 </div>
                                 <div className="relative z-10 flex items-center justify-between mt-auto">
                                    <div className="flex flex-col">
                                       <div className="text-xl font-black text-indigo-600 font-mono tracking-tighter leading-none">
                                          {saleType === 'retail' ? product.priceRetail : product.priceWholesale}
                                          <span className="text-[10px] ml-1 uppercase">DH</span>
                                       </div>
                                       <div className="flex items-center gap-1.5 mt-1">
                                          <div className="px-1.5 py-0.5 bg-slate-100 rounded text-[8px] font-black text-slate-500 flex items-center gap-1">
                                             <span className="opacity-50">ش:</span> {product.costPrice}
                                          </div>
                                          <div className={cn(
                                            "px-1.5 py-0.5 rounded text-[8px] font-black flex items-center gap-1",
                                            product.stock <= product.minStock ? "bg-rose-100 text-rose-600" : "bg-emerald-100 text-emerald-600"
                                          )}>
                                             <span className="opacity-50">ك:</span> {product.stock}
                                          </div>
                                       </div>
                                    </div>
                                    <div className="w-10 h-10 bg-indigo-50 rounded-2xl text-indigo-600 flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-all shadow-indigo-100 group-hover:shadow-lg">
                                       <Plus className="w-5 h-5" />
                                    </div>
                                 </div>
                              </motion.button>
                            );
                         }

                         // Standard Classic High-Density Card
                         return (
                          <motion.button
                            key={product.id}
                            whileTap={{ scale: 0.94 }}
                            onClick={() => addToCart(product)}
                            className={cn(
                              "relative flex flex-col justify-between p-2.5 h-28 rounded-2xl border transition-all duration-200 text-right group select-none shadow-sm hover:shadow-md",
                              isWhite 
                                ? "bg-white border-slate-200 text-slate-800 hover:border-indigo-400" 
                                : cn("border-white/20 text-white hover:border-white/50", colorObj.class)
                            )}
                          >
                            <div className="flex-1 flex flex-col">
                              <div className="flex justify-between items-start mb-1">
                                <Plus className={cn(
                                  "w-3 h-3 transition-transform group-hover:rotate-90",
                                  isWhite ? "text-slate-300 group-hover:text-indigo-500" : "text-white/30"
                                )} />
                                <div className={cn(
                                  "w-1.5 h-1.5 rounded-full",
                                  product.stock <= product.minStock ? "bg-rose-500" : "bg-emerald-400"
                                )} />
                              </div>
                              <span className="font-black text-[11px] leading-[1.3] line-clamp-2 uppercase tracking-tight overflow-hidden">
                                {product.name}
                              </span>
                            </div>
                            
                            <div className={cn(
                              "w-full px-2 py-1 rounded-xl border mt-2 flex flex-col shadow-inner transition-colors",
                              isWhite ? "bg-slate-50 border-slate-100 group-hover:bg-white group-hover:border-indigo-100" : "bg-black/20 border-white/5 group-hover:bg-black/30"
                            )}>
                              <div className="font-mono font-black text-[14px] leading-none mb-1 text-center">
                                {saleType === 'retail' ? product.priceRetail : product.priceWholesale}
                                <span className="text-[8px] opacity-60 ml-0.5">DH</span>
                              </div>
                              <div className="flex justify-between items-center text-[7.5px] font-black border-t border-black/5 pt-1 mt-0.5 opacity-80 uppercase tracking-tighter">
                                <span className={isWhite ? "text-slate-400" : "text-white/60"}>ش: {product.costPrice}</span>
                                <span className={cn(
                                  product.stock <= product.minStock 
                                    ? "text-rose-500" 
                                    : (isWhite ? "text-emerald-600" : "text-emerald-300")
                                )}>ك: {product.stock}</span>
                              </div>
                            </div>
                          </motion.button>
                         );
                      })}
                   </div>
                </div>
             </div>
          </div>

          {/* 3. Right Sidebar - Slimmer & cleaner */}
          <div className={cn("w-[110px] bg-slate-50 border-l border-slate-200 flex flex-col overflow-hidden z-20", (viewStyle === 'split' || viewStyle === 'modern') ? "hidden" : "flex")}>
             <div className="p-2 bg-slate-100 border-b border-slate-200 text-center">
                <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest leading-none">الأقسام</span>
             </div>
             <div className="flex-1 overflow-y-auto no-scrollbar p-1.5 flex flex-col gap-1 content-start">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={cn(
                      "py-3 px-1 rounded-lg flex items-center justify-center text-center font-black transition-all border text-[9px] uppercase leading-tight shadow-sm",
                      selectedCategory === cat
                        ? "bg-slate-900 text-white border-slate-900 scale-[1.02] shadow-md"
                        : "bg-white text-slate-500 border-slate-200 hover:border-indigo-400 hover:text-indigo-600"
                    )}
                  >
                    {cat}
                  </button>
                ))}
             </div>
          </div>
        </div>

        {/* Mobile View - Functional Tab Switcher */}
        <div className="lg:hidden flex-1 flex flex-col overflow-hidden bg-white">
          {activeMobileTab === 'cart' ? (
            <div className="flex-1 flex flex-col overflow-hidden">
               <div className="p-4 border-b border-slate-200 bg-white flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="bg-indigo-100 p-2 rounded-lg text-indigo-600">
                      <ShoppingCart className="w-5 h-5" />
                    </div>
                    <h3 className="font-black text-slate-800">السلة</h3>
                  </div>
                  {cart.length > 0 && (
                    <button 
                      onClick={() => setCart([])}
                      className="text-xs font-black text-red-500 hover:bg-red-50 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1"
                    >
                      <Trash2 className="w-4 h-4" />
                      خوي كولشي
                    </button>
                  )}
               </div>

               {/* Mobile Cart List */}
               <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  <AnimatePresence mode="popLayout">
                    {cart.map((item, index) => (
                      <motion.div
                        key={`${item.productId}-${item.type}`}
                        layout
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        onClick={() => {
                          setEditingItem(item);
                          setEditingIndex(index);
                        }}
                        className="bg-white border-2 border-slate-100 rounded-2xl p-3 flex items-center gap-3 shadow-sm active:scale-98 transition-all"
                      >
                         <div className="flex-1 flex flex-col">
                            <span className="text-xs font-black text-slate-900 leading-tight">{item.name}</span>
                            <div className="flex items-center gap-2 mt-1">
                               <span className="text-[10px] font-bold text-slate-400">{item.quantity} x {item.price} DH</span>
                               {item.discount > 0 && <span className="text-[10px] font-bold text-emerald-500">(-{item.discount})</span>}
                            </div>
                         </div>
                         <div className="text-right flex flex-col items-end gap-1">
                            <span className="text-sm font-black text-indigo-600">{( (item.price - (item.discount || 0)) * item.quantity).toFixed(2)} DH</span>
                            <button 
                              onClick={(e) => {
                                e.stopPropagation();
                                setCart(cart.filter((_, i) => i !== index));
                              }}
                              className="p-1.5 bg-red-50 text-red-500 rounded-lg"
                            >
                               <Trash2 className="w-4 h-4" />
                            </button>
                         </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                  
                  {cart.length === 0 && (
                    <div className="h-full flex flex-col items-center justify-center text-slate-300 py-12">
                       <ShoppingCart className="w-16 h-16 opacity-20 mb-4" />
                       <p className="font-bold">السلة خاوية</p>
                    </div>
                  )}
               </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col overflow-hidden bg-slate-50">
               {/* Mobile Category Navigation + Stats */}
               <div className="p-3 bg-white border-b border-slate-200 shadow-sm">
                  <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                     {categories.map(cat => (
                        <button
                          key={cat}
                          onClick={() => {
                           setSelectedCategory(cat);
                           if (speedMode) inputRef.current?.focus();
                         }}
                          className={cn(
                            "px-4 py-2 rounded-xl text-xs font-black whitespace-nowrap transition-all",
                            selectedCategory === cat ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-500"
                          )}
                        >
                          {cat}
                        </button>
                     ))}
                  </div>
               </div>

               {/* Mobile Product Grid */}
               <div className={cn("flex-1 overflow-y-auto", viewStyle === 'classic' ? "p-2" : "p-4")}>
                  <div className={cn(
                    "grid gap-2",
                    viewStyle === 'classic' ? "grid-cols-3" : "grid-cols-2"
                  )}>
                    {filteredProducts.map(product => {
                      const colorObj = colors.find(c => c.name === product.displayColor) || colors[4];
                      const isWhite = colorObj.name === 'بيض';

                      if (viewStyle === 'modern') {
                        return (
                          <button
                            key={product.id}
                            onClick={() => addToCart(product)}
                            className={cn(
                              "bg-white p-3 rounded-2xl border-2 flex flex-col justify-between h-40 text-right shadow-sm active:scale-95 transition-all overflow-hidden relative group",
                              colorObj.border || 'border-slate-100'
                            )}
                          >
                             <div className="relative z-10">
                                <span className="text-[10px] font-black text-indigo-500 lowercase">{product.category}</span>
                                <h4 className="font-black text-slate-800 text-xs mt-1 leading-tight line-clamp-2">{product.name}</h4>
                             </div>
                             <div className="relative z-10 flex items-center justify-between mt-auto pt-2">
                                <div className="text-sm font-black text-indigo-600">
                                   {saleType === 'retail' ? product.priceRetail : product.priceWholesale} DH
                                </div>
                                <div className="p-2 bg-indigo-50 rounded-lg text-indigo-600">
                                   <Plus className="w-4 h-4" />
                                </div>
                             </div>
                          </button>
                        );
                      }

                      return (
                        <button
                          key={product.id}
                          onClick={() => addToCart(product)}
                          className={cn(
                            "flex flex-col justify-between p-2 h-24 rounded shadow-sm border border-black/5 active:scale-95 transition-all text-center",
                            colorObj.class,
                            isWhite ? "text-slate-800 border-slate-200" : "text-white"
                          )}
                        >
                           <div className="flex-1 flex items-center justify-center">
                              <span className="font-black text-[10px] leading-tight line-clamp-3 uppercase tracking-tighter">
                                 {product.name}
                              </span>
                           </div>
                           <div className={cn(
                              "w-full py-0.5 text-center font-black text-[11px] rounded border border-black/10 mt-1",
                              isWhite ? "bg-slate-100" : "bg-black/20"
                           )}>
                              {saleType === 'retail' ? product.priceRetail : product.priceWholesale}
                           </div>
                        </button>
                      );
                    })}
                  </div>
               </div>
            </div>
          )}
        </div>

        {/* Footer Bar */}
      <div className="bg-white border-t border-slate-200 p-2 lg:p-4 shadow-2xl z-20">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          {/* Mobile Footer - Matches Video */}
          <div className="lg:hidden flex items-center justify-between w-full gap-2">
            <button 
              onClick={() => setActiveMobileTab(activeMobileTab === 'products' ? 'cart' : 'products')}
              className={cn(
                "p-3 rounded-2xl transition-all relative",
                activeMobileTab === 'cart' ? "bg-indigo-600 text-white shadow-lg shadow-indigo-200" : "bg-slate-100 text-slate-600"
              )}
            >
              {activeMobileTab === 'products' ? (
                <div className="relative">
                  <ShoppingCart className="w-6 h-6" />
                  {cart.length > 0 && (
                    <span className="absolute -top-2 -right-2 bg-red-500 text-white text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center border-2 border-white">
                      {cart.length}
                    </span>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-0.5">
                  <div className="w-2 h-2 bg-current rounded-sm"></div>
                  <div className="w-2 h-2 bg-current rounded-sm"></div>
                  <div className="w-2 h-2 bg-current rounded-sm"></div>
                  <div className="w-2 h-2 bg-current rounded-sm"></div>
                </div>
              )}
            </button>
            
            <div className="flex-1 flex items-center justify-between bg-slate-900 px-4 py-3 rounded-2xl shadow-inner">
              <div className="flex flex-col">
                <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">المجموع</span>
                <span className="text-lg font-black text-white">{(total || 0).toFixed(2)} <span className="text-[10px] text-slate-400">DH</span></span>
              </div>
              <div className="w-px h-6 bg-white/10 mx-2"></div>
              <div className="flex flex-col items-end">
                <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">البياس</span>
                <span className="text-lg font-black text-emerald-400">{cart.length}</span>
              </div>
            </div>

            <button 
              disabled={cart.length === 0}
              onClick={() => setShowCheckout(true)}
              className="bg-indigo-600 disabled:bg-slate-300 text-white p-4 rounded-2xl shadow-lg active:scale-95 transition-all"
            >
              <CheckCircle2 className="w-6 h-6" />
            </button>
          </div>

          {/* Desktop Footer */}
          <div className="hidden lg:flex items-center gap-8">
            <div className="flex flex-col">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">المجموع + التاكس</span>
              <span className="text-3xl font-black text-indigo-600">{(total || 0).toFixed(2)} <span className="text-xs">درهم</span></span>
            </div>
            <div className="h-10 w-px bg-slate-200"></div>
            <div className="flex flex-col">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">شحال من بياسة</span>
              <span className="text-2xl font-black text-slate-800">{cart.length}</span>
            </div>
          </div>

          <div className="hidden lg:flex gap-3">
            <button onClick={() => setCart([])} className="px-6 py-4 bg-slate-100 hover:bg-slate-200 rounded-2xl font-black text-slate-600 transition-all">حبس (F8)</button>
            <button disabled={cart.length === 0} onClick={() => setShowCheckout(true)} className="px-12 py-4 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-300 rounded-2xl font-black text-xl text-white shadow-xl shadow-indigo-200 transition-all flex items-center gap-3">خلص (F4) <ChevronLeft className="w-6 h-6" /></button>
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      {confirmModal && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md flex items-center justify-center z-[200] p-4">
          <div className="bg-white w-full max-w-md rounded-[40px] shadow-2xl overflow-hidden animate-in zoom-in duration-300">
            <div className="p-8 text-center space-y-6">
              <div className={cn(
                "w-20 h-20 rounded-full flex items-center justify-center mx-auto",
                confirmModal.type === 'danger' ? "bg-red-100 text-red-600" : 
                confirmModal.type === 'warning' ? "bg-amber-100 text-amber-600" : 
                "bg-indigo-100 text-indigo-600"
              )}>
                {confirmModal.type === 'danger' ? <Trash2 className="w-10 h-10" /> : 
                 confirmModal.type === 'warning' ? <AlertTriangle className="w-10 h-10" /> : 
                 <ShoppingCart className="w-10 h-10" />}
              </div>
              <div className="space-y-2">
                <h3 className="text-2xl font-black text-slate-800">{confirmModal.title}</h3>
                <p className="text-slate-500 font-bold whitespace-pre-line">{confirmModal.message}</p>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <button 
                  onClick={() => setConfirmModal(null)}
                  className="py-4 bg-slate-100 hover:bg-slate-200 text-slate-600 font-black rounded-2xl transition-all"
                >
                  رجع
                </button>
                <button 
                  onClick={() => {
                    confirmModal.onConfirm();
                    setConfirmModal(null);
                  }}
                  className={cn(
                    "py-4 text-white font-black rounded-2xl shadow-xl transition-all flex items-center justify-center gap-2",
                    confirmModal.type === 'danger' ? "bg-red-600 hover:bg-red-700 shadow-red-200" : 
                    confirmModal.type === 'warning' ? "bg-amber-500 hover:bg-amber-600 shadow-amber-200" : 
                    "bg-indigo-600 hover:bg-indigo-700 shadow-indigo-200"
                  )}
                >
                  {isProcessing ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle2 className="w-5 h-5" />}
                  أكد (Enter)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Barcode Scanner Modal */}
      {showScanner && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-[200] flex items-center justify-center p-4">
          <div className="bg-white rounded-[40px] w-full max-w-md overflow-hidden shadow-2xl">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xl font-black text-slate-800">سكان الباركود</h3>
              <button onClick={() => setShowScanner(false)} className="p-2 hover:bg-slate-100 rounded-full transition-colors">
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="p-6">
              <div id="reader" className="w-full overflow-hidden rounded-2xl border-2 border-dashed border-slate-200"></div>
              <p className="text-center text-slate-500 font-bold mt-4">وجه الكاميرا للباركود باش تسكانيه</p>
            </div>
          </div>
        </div>
      )}

      {/* Success Modal */}
      {showSuccess && lastSale && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[150] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in duration-200">
            <div className="p-8 text-center">
              <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-6">
                <CheckCircle2 className="w-12 h-12" />
              </div>
              <h3 className="text-2xl font-black text-slate-800 mb-2">دازت البيعة بنجاح!</h3>
              <p className="text-slate-500 font-bold mb-4">تسجلات الفاتورة نمرة {lastSale.invoiceNumber} بنجاح.</p>
              
              <div className="flex justify-center gap-2 mb-8 bg-slate-50 p-1 rounded-xl border border-slate-200 w-fit mx-auto">
                <button 
                  onClick={() => setReceiptWidth('80mm')}
                  className={cn(
                    "px-4 py-2 rounded-lg text-xs font-black transition-all",
                    receiptWidth === '80mm' ? "bg-slate-900 text-white shadow-lg" : "text-slate-400 hover:bg-slate-100"
                  )}
                >
                  80mm
                </button>
                <button 
                  onClick={() => setReceiptWidth('58mm')}
                  className={cn(
                    "px-4 py-2 rounded-lg text-xs font-black transition-all",
                    receiptWidth === '58mm' ? "bg-slate-900 text-white shadow-lg" : "text-slate-400 hover:bg-slate-100"
                  )}
                >
                  58mm
                </button>
                <button 
                  onClick={() => setReceiptWidth('A4')}
                  className={cn(
                    "px-4 py-2 rounded-lg text-xs font-black transition-all",
                    receiptWidth === 'A4' ? "bg-slate-900 text-white shadow-lg" : "text-slate-400 hover:bg-slate-100"
                  )}
                >
                  A4
                </button>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <button 
                  onClick={() => {
                    window.print();
                  }}
                  className="flex items-center justify-center gap-2 bg-indigo-600 text-white py-4 rounded-2xl font-black shadow-lg shadow-indigo-200 hover:bg-indigo-500 transition-all active:scale-95"
                >
                  <Printer className="w-5 h-5" />
                  خرج الفاتورة
                </button>
                <button 
                  onClick={() => setShowSuccess(false)}
                  className="bg-slate-100 text-slate-600 py-4 rounded-2xl font-black hover:bg-slate-200 transition-all active:scale-95"
                >
                  سد
                </button>
              </div>
            </div>
          </div>
          {/* Hidden Receipt for Printing */}
          <div className="hidden print:block">
            <Receipt 
              sale={lastSale} 
              businessName={storeSettings?.name}
              businessAddress={storeSettings?.address}
              businessPhone={storeSettings?.phone}
              thankYouMessage={storeSettings?.thankYouMessage}
              footerNote={storeSettings?.footerNote}
              logoUrl={storeSettings?.showLogo ? storeSettings?.logo : undefined}
              width={receiptWidth}
            />
          </div>
        </div>
      )}

      {/* Edit Item Modal */}
      {editingItem && editingIndex !== null && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-md rounded-[32px] shadow-2xl overflow-hidden animate-in zoom-in duration-200 my-auto">
            <div className="p-5 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
              <div className="w-10"></div>
              <h3 className="text-lg font-black text-slate-800 text-center flex-1 truncate px-2">{editingItem.name}</h3>
              <button 
                onClick={() => {
                  setEditingItem(null);
                  setEditingIndex(null);
                }}
                className="w-10 h-10 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-400 hover:text-slate-600 shadow-sm transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-6 space-y-5">
              {/* Price Selection */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black text-slate-400 uppercase tracking-wider">سعر البيع</label>
                  <div className="flex bg-slate-100 p-1 rounded-xl">
                    {[1, 2, 3].map(num => {
                      const product = products.find(p => p.id === editingItem.productId);
                      const pPrice = num === 1 ? product?.priceRetail : (num === 2 ? product?.priceWholesale : product?.price3);
                      // Determine if this price is currently selected
                      const isSelected = editingItem.price === pPrice;
                      
                      return (
                        <button 
                          key={num}
                          onClick={() => setEditingItem({ ...editingItem, price: pPrice || 0 })}
                          className={cn(
                            "w-10 h-8 rounded-lg font-black text-xs transition-all flex items-center justify-center",
                            isSelected ? "bg-white text-indigo-600 shadow-sm" : "text-slate-400 hover:text-slate-600"
                          )}
                        >
                          {num}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="relative">
                  <input 
                    type="number" 
                    className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl font-black text-slate-800 text-center text-2xl outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                    value={editingItem.price}
                    onChange={(e) => setEditingItem({ ...editingItem, price: parseFloat(e.target.value) || 0 })}
                  />
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold">DH</div>
                </div>
              </div>

              {/* Quantity */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black text-slate-400 uppercase tracking-wider">الكمية</label>
                  <div className="text-xs font-black text-indigo-600 bg-indigo-50 px-2 py-1 rounded-lg">
                    {(() => {
                      const discountVal = editingItem.discountType === 'amount' 
                        ? (editingItem.discount || 0) 
                        : (editingItem.price * (editingItem.discount || 0) / 100);
                      const finalPrice = editingItem.price - discountVal;
                      return (finalPrice * editingItem.quantity).toFixed(2);
                    })()} DH
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <button 
                    onClick={() => setEditingItem({ ...editingItem, quantity: Math.max(0.1, editingItem.quantity - 1) })}
                    className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-600 flex items-center justify-center hover:bg-slate-200 transition-all active:scale-95"
                  >
                    <Minus className="w-6 h-6" />
                  </button>
                  <input 
                    type="number" 
                    className="flex-1 p-4 bg-slate-50 border border-slate-200 rounded-2xl font-black text-slate-800 text-center text-2xl outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                    value={editingItem.quantity}
                    onChange={(e) => setEditingItem({ ...editingItem, quantity: parseFloat(e.target.value) || 0 })}
                  />
                  <button 
                    onClick={() => setEditingItem({ ...editingItem, quantity: editingItem.quantity + 1 })}
                    className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-600 flex items-center justify-center hover:bg-slate-200 transition-all active:scale-95"
                  >
                    <Plus className="w-6 h-6" />
                  </button>
                </div>
              </div>

              {/* Discount */}
              <div className="space-y-3">
                <label className="text-xs font-black text-slate-400 uppercase tracking-wider">الخصم</label>
                <div className="flex items-center gap-2">
                  <input 
                    type="number" 
                    className="flex-1 p-4 bg-slate-50 border border-slate-200 rounded-2xl font-black text-slate-800 text-center text-xl outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                    value={editingItem.discount || ''}
                    onChange={(e) => setEditingItem({ ...editingItem, discount: parseFloat(e.target.value) || 0 })}
                    placeholder="0.0"
                  />
                  <button 
                    onClick={() => setEditingItem({ ...editingItem, discountType: editingItem.discountType === 'amount' ? 'percentage' : 'amount' })}
                    className="w-20 h-14 rounded-2xl bg-slate-900 text-white flex items-center justify-center font-black transition-all active:scale-95"
                  >
                    {editingItem.discountType === 'amount' ? 'DH' : '%'}
                  </button>
                </div>
              </div>

              {/* Note / Barcode */}
              <div className="space-y-3">
                <label className="text-xs font-black text-slate-400 uppercase tracking-wider">ملاحظة للمنتج تظهر في الفاتورة</label>
                <div className="relative">
                  <div className="absolute right-4 top-4 text-slate-400">
                    <FileText className="w-5 h-5" />
                  </div>
                  <input 
                    type="text"
                    className="w-full p-4 pr-12 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-slate-700 text-right outline-none focus:ring-2 focus:ring-indigo-500"
                    placeholder="مثلا: اللون | الرقم التسلسلي..."
                    value={editingItem.note || ''}
                    onChange={(e) => setEditingItem({ ...editingItem, note: e.target.value })}
                  />
                </div>
              </div>

              {/* Info Grid */}
              <div className="grid grid-cols-1 gap-2 pt-2">
                <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                  <span className="text-slate-500 font-black text-xs">الكمية المتوفرة</span>
                  <span className="font-black text-slate-800">{products.find(p => p.id === editingItem.productId)?.stock || 0}</span>
                </div>
                <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                  <span className="text-slate-500 font-black text-xs">سعر التكلفة</span>
                  <span className="font-black text-slate-800">{products.find(p => p.id === editingItem.productId)?.costPrice || 0} DH</span>
                </div>
              </div>

              {/* Actions */}
              <div className="space-y-3 pt-4">
                <button 
                  onClick={() => {
                    const newCart = cart.filter((_, i) => i !== editingIndex);
                    setCart(newCart);
                    setEditingItem(null);
                    setEditingIndex(null);
                    toast.error('تم حذف المنتج من القائمة');
                  }}
                  className="w-full flex items-center justify-center gap-2 bg-red-50 text-red-600 font-black p-4 rounded-2xl transition-all hover:bg-red-100 active:scale-95 border border-red-200"
                >
                  <Trash2 className="w-5 h-5" />
                  إلغاء المنتج من القائمة
                </button>

                <div className="grid grid-cols-2 gap-4">
                  <button 
                    onClick={() => {
                      updateItem(editingIndex, editingItem);
                      setEditingItem(null);
                      setEditingIndex(null);
                      toast.success('تم التحديث بنجاح');
                    }}
                    className="bg-indigo-600 text-white p-4 rounded-2xl font-black text-lg shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all active:scale-95"
                  >
                    متابعة
                  </button>
                  <button 
                    onClick={() => {
                      setEditingItem(null);
                      setEditingIndex(null);
                    }}
                    className="bg-slate-100 text-slate-600 p-4 rounded-2xl font-black text-lg hover:bg-slate-200 transition-all active:scale-95"
                  >
                    تراجع
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Checkout Modal */}
      {showCheckout && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-4xl rounded-[40px] shadow-2xl overflow-hidden animate-in zoom-in duration-300 flex flex-col max-h-[90vh]">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <div className="flex items-center gap-3">
                <div className="bg-indigo-600 p-2 rounded-xl text-white">
                  <CreditCard className="w-6 h-6" />
                </div>
                <h3 className="text-2xl font-black text-slate-800">كمل البيعة</h3>
              </div>
              <button onClick={() => setShowCheckout(false)} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
                <X className="w-6 h-6 text-slate-400" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 lg:p-8 grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-12">
              {/* Left Side: Payment Details */}
              <div className="space-y-6 lg:space-y-8">
                <div className="space-y-3 lg:space-y-4">
                  <label className="text-[10px] lg:text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                    <Banknote className="w-4 h-4" />
                    كيفاش غيخلص
                  </label>
                  <div className="grid grid-cols-3 gap-2 lg:gap-3">
                    {(['cash', 'credit', 'card'] as const).map(type => (
                      <button
                        key={type}
                        onClick={() => {
                          setPaymentType(type as any);
                          if (type === 'credit') {
                            setPaidAmount(0);
                            setPaidAmountInput('0');
                          } else {
                            setPaidAmount(total);
                            setPaidAmountInput(total.toString());
                          }
                        }}
                        className={cn(
                          "p-3 lg:p-5 rounded-2xl lg:rounded-3xl border-2 flex flex-col items-center gap-2 lg:gap-3 transition-all active:scale-95",
                          paymentType === type 
                            ? "border-indigo-600 bg-indigo-50 text-indigo-700 shadow-lg shadow-indigo-100" 
                            : "border-slate-100 text-slate-400 hover:border-slate-200 hover:bg-slate-50"
                        )}
                        title={type === 'cash' ? 'Alt + C' : type === 'credit' ? 'Alt + D' : 'Alt + B'}
                      >
                        {type === 'cash' && <Banknote className="w-5 h-5 lg:w-7 lg:h-7" />}
                        {type === 'credit' && <CreditCard className="w-5 h-5 lg:w-7 lg:h-7" />}
                        {type === 'card' && <Calculator className="w-5 h-5 lg:w-7 lg:h-7" />}
                        <span className="text-[10px] lg:text-sm font-black">
                          {type === 'cash' ? 'كاش (C)' : type === 'credit' ? 'كريدي (D)' : 'كارط (B)'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 lg:space-y-4">
                  <label className="text-[10px] lg:text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                    <User className="w-4 h-4" />
                    الكليان
                  </label>
                  
                  <div className="relative">
                    <div className="relative group">
                      <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                      <input 
                        type="text"
                        className="w-full p-4 lg:p-5 pr-12 bg-slate-50 border-2 border-slate-100 rounded-2xl lg:rounded-3xl font-black text-slate-700 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all text-sm lg:text-base"
                        placeholder="اكتب سمية الكليان أو نمرة التلفون..."
                        value={selectedCustomer ? (customers.find(c => c.id === selectedCustomer)?.name || '') : customerSearch}
                        onChange={(e) => {
                          if (selectedCustomer) setSelectedCustomer(null);
                          setCustomerSearch(e.target.value);
                          setShowCustomerDropdown(true);
                        }}
                        onFocus={() => setShowCustomerDropdown(true)}
                      />
                      {selectedCustomer && (
                        <button 
                          onClick={() => {
                            setSelectedCustomer(null);
                            setCustomerSearch('');
                          }}
                          className="absolute left-4 top-1/2 -translate-y-1/2 w-8 h-8 bg-slate-200 text-slate-500 rounded-full flex items-center justify-center hover:bg-red-100 hover:text-red-500 transition-all"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {showCustomerDropdown && (
                      <>
                        <div className="fixed inset-0 z-10" onClick={() => setShowCustomerDropdown(false)}></div>
                        <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-slate-200 rounded-2xl shadow-2xl z-20 max-h-64 overflow-y-auto animate-in fade-in slide-in-from-top-2 duration-200">
                          <button
                            onClick={() => {
                              setSelectedCustomer(null);
                              setCustomerSearch('');
                              setShowCustomerDropdown(false);
                            }}
                            className="w-full p-4 text-right hover:bg-slate-50 border-b border-slate-50 flex items-center justify-between group"
                          >
                            <span className="font-black text-slate-800">كليان كاش (عادي)</span>
                            <div className="w-6 h-6 rounded-full border-2 border-slate-200 group-hover:border-indigo-500 transition-colors"></div>
                          </button>
                          
                          {customers
                            .filter(c => 
                              c.name.toLowerCase().includes(customerSearch.toLowerCase()) || 
                              (c.phone && c.phone.includes(customerSearch))
                            )
                            .map(c => (
                              <button
                                key={c.id}
                                onClick={() => {
                                  setSelectedCustomer(c.id!);
                                  if (c.sellingPriceType) {
                                    setSaleType(c.sellingPriceType as SaleType);
                                  }
                                  setShowCustomerDropdown(false);
                                  setCustomerSearch('');
                                }}
                                className="w-full p-4 text-right hover:bg-indigo-50 border-b border-slate-50 flex flex-col gap-1 transition-colors"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="font-black text-slate-800">{c.name}</span>
                                  {c.balance > 0 && <span className="text-[10px] font-black bg-rose-100 text-rose-600 px-2 py-0.5 rounded-full">كريدي: {c.balance} DH</span>}
                                </div>
                                {c.phone && <div className="text-xs font-bold text-slate-400">{c.phone}</div>}
                              </button>
                            ))
                          }
                          
                          {customers.filter(c => 
                            c.name.toLowerCase().includes(customerSearch.toLowerCase()) || 
                            (c.phone && c.phone.includes(customerSearch))
                          ).length === 0 && customerSearch && (
                            <div className="p-8 text-center text-slate-400 italic font-bold">
                              ما كاين حتى كليان بهاد السمية
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>

                  {!selectedCustomer && (
                    <div className="grid grid-cols-2 gap-3 animate-in slide-in-from-top-2">
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">الاسم (اختياري)</label>
                        <input 
                          type="text"
                          className="w-full p-3 bg-slate-50 border-2 border-slate-100 rounded-xl font-bold text-slate-700 outline-none focus:border-indigo-500 transition-all text-sm"
                          value={walkInCustomerName}
                          onChange={e => setWalkInCustomerName(e.target.value)}
                          placeholder="سمية الكليان"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">رقم الهاتف (اختياري)</label>
                        <input 
                          type="tel"
                          className="w-full p-3 bg-slate-50 border-2 border-slate-100 rounded-xl font-bold text-slate-700 outline-none focus:border-indigo-500 transition-all text-sm"
                          value={walkInCustomerPhone}
                          onChange={e => setWalkInCustomerPhone(e.target.value)}
                          placeholder="06..."
                        />
                      </div>
                    </div>
                  )}

                  {selectedCustomer && (
                    <div className="p-3 lg:p-4 bg-rose-50 border border-rose-100 rounded-xl lg:rounded-2xl flex items-center justify-between animate-in slide-in-from-top-2">
                      <span className="text-xs lg:text-sm font-black text-rose-600">الكريدي القديم لي عليه:</span>
                      <span className="text-sm lg:text-base font-black text-rose-700">
                        {customers.find(c => c.id === selectedCustomer)?.balance || 0} DH
                      </span>
                    </div>
                  )}
                </div>

                {paymentType === 'credit' && selectedCustomer && (
                  <div className="space-y-3 lg:space-y-4 animate-in slide-in-from-top-2 duration-200">
                    <label className="text-[10px] lg:text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                      <Calendar className="w-4 h-4" />
                      فوقاش غيخلص (على حساب شنو تفهمتو)
                    </label>
                    <div className="p-4 lg:p-5 bg-amber-50 border-2 border-amber-100 rounded-2xl lg:rounded-3xl font-black text-amber-700 flex items-center justify-between text-sm lg:text-base">
                      <span>{customers.find(c => c.id === selectedCustomer)?.creditPeriodDays || 0} يوم</span>
                      <span className="text-base lg:text-lg">
                        {(() => {
                          const customer = customers.find(c => c.id === selectedCustomer);
                          if (customer?.creditPeriodDays) {
                            const date = new Date();
                            date.setDate(date.getDate() + customer.creditPeriodDays);
                            return format(date, 'yyyy-MM-dd');
                          }
                          return 'ما محددش';
                        })()}
                      </span>
                    </div>
                  </div>
                )}

                <div className="space-y-3 lg:space-y-4">
                  <label className="text-[10px] lg:text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                    <FileText className="w-4 h-4" />
                    ملاحظة زايدة
                  </label>
                  <textarea 
                    className="w-full p-4 lg:p-5 bg-slate-50 border-2 border-slate-100 rounded-2xl lg:rounded-3xl font-bold text-slate-700 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all h-24 lg:h-32 resize-none text-sm lg:text-base"
                    placeholder="زيد شي ملاحظات على هاد البيعة..."
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </div>
              </div>

              {/* Right Side: Totals & Paid Amount */}
              <div className="bg-slate-900 rounded-3xl lg:rounded-[40px] p-6 lg:p-8 text-white flex flex-col">
                <div className="space-y-6 lg:space-y-8 flex-1">
                  <div className="flex justify-between items-end">
                    <div className="flex flex-col">
                      <span className="text-slate-400 font-bold text-xs">المجموع بلا رميز</span>
                      <span className="text-lg lg:text-xl font-black text-slate-300">{(subtotal || 0).toFixed(2)}</span>
                    </div>
                    <div className="flex flex-col items-end">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-slate-400 font-bold text-xs">الرميز</span>
                        <div className="flex bg-white/10 p-1 rounded-xl">
                          <button 
                            onClick={() => setDiscountType('amount')}
                            className={cn(
                              "px-2 lg:px-3 py-1 rounded-lg text-[8px] lg:text-[10px] font-black transition-all",
                              discountType === 'amount' ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
                            )}
                          >
                            درهم
                          </button>
                          <button 
                            onClick={() => setDiscountType('percentage')}
                            className={cn(
                              "px-2 lg:px-3 py-1 rounded-lg text-[8px] lg:text-[10px] font-black transition-all",
                              discountType === 'percentage' ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
                            )}
                          >
                            %
                          </button>
                        </div>
                      </div>
                      <input 
                        ref={discountInputRef}
                        type="text" 
                        inputMode="decimal"
                        className="w-24 lg:w-32 bg-white/10 border-none rounded-xl text-right p-2 lg:p-3 font-black text-indigo-400 focus:ring-2 focus:ring-indigo-500 text-lg lg:text-xl transition-shadow duration-200"
                        value={discountInput}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === '' || /^\d*\.?\d*$/.test(val)) {
                            setDiscountInput(val);
                            setDiscount(parseFloat(val) || 0);
                          }
                        }}
                        title="Alt + X"
                      />
                    </div>
                  </div>

                  <div className="h-px bg-white/10"></div>

                  <div className="flex justify-between items-center">
                    <span className="text-slate-400 font-black text-base lg:text-lg">المجموع اللخر</span>
                    <span className="text-3xl lg:text-5xl font-black text-indigo-400">{(total || 0).toFixed(2)} <span className="text-xs lg:text-sm">DH</span></span>
                  </div>

                  <div className="space-y-3 lg:space-y-4">
                    <div className="flex justify-between items-center">
                      <label className="text-xs font-black text-slate-400">شحال عطاك (Alt + P)</label>
                      <div className="flex gap-1 lg:gap-2">
                        {[total, 50, 100, 200].map(val => (
                          <button 
                            key={val}
                            onClick={() => {
                              setPaidAmount(val);
                              setPaidAmountInput(val.toString());
                            }}
                            className="px-2 lg:px-3 py-1 lg:py-1.5 bg-white/10 hover:bg-white/20 rounded-lg text-[8px] lg:text-[10px] font-black transition-all"
                          >
                            {(val || 0).toFixed(0)}
                          </button>
                        ))}
                      </div>
                    </div>
                    <input 
                      ref={paidAmountInputRef}
                      type="text" 
                      inputMode="decimal"
                      className="w-full bg-white/10 border-none rounded-2xl lg:rounded-3xl p-4 lg:p-6 text-3xl lg:text-5xl font-black text-emerald-400 text-center focus:ring-4 focus:ring-emerald-500/50 transition-shadow duration-200"
                      value={paidAmountInput}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '' || /^\d*\.?\d*$/.test(val)) {
                          setPaidAmountInput(val);
                          setPaidAmount(parseFloat(val) || 0);
                        }
                      }}
                      placeholder="0.00"
                    />
                  </div>

                  <div className="flex justify-between items-center bg-white/5 p-4 lg:p-6 rounded-2xl lg:rounded-3xl">
                    <span className="text-slate-400 font-black text-base lg:text-lg">شحال غترد ليه</span>
                    <span className={cn(
                      "text-2xl lg:text-4xl font-black transition-all",
                      paidAmount >= total ? "text-amber-400" : "text-red-400"
                    )}>
                      {Math.max(0, (paidAmount || 0) - (total || 0)).toFixed(2)}
                    </span>
                  </div>
                </div>

                <motion.button
                  whileHover={{ scale: 1.02, backgroundColor: "#4f46e5" }}
                  whileTap={{ scale: 0.98 }}
                  disabled={isProcessing || (paymentType === 'cash' && paidAmount < total)}
                  onClick={handleCheckout}
                  className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-600 py-4 lg:py-6 rounded-2xl lg:rounded-3xl font-black text-xl lg:text-2xl shadow-2xl shadow-indigo-900/50 transition-all flex items-center justify-center gap-3 lg:gap-4 mt-6 lg:mt-8 active:scale-95"
                  title="Alt + S"
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="w-6 h-6 lg:w-8 lg:h-8 animate-spin" />
                      <span>كنسجلوا...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-6 h-6 lg:w-8 lg:h-8" />
                      <span>أكد البيعة (S)</span>
                    </>
                  )}
                </motion.button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
