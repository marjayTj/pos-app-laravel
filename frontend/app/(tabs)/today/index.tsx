import AppHeader from '@/components/header/AppHeader';
import NavbarBottom from '@/components/header/NavbarBottom';
import FilterPanel, { FilterOption } from '@/components/today/FilterPanel';
import FilterPill from '@/components/today/FilterPill';
import OldReceiptsButton from '@/components/today/OldReceiptsButton';
import ReceiptDetail, { type ReceiptDetailData } from '@/components/receipts/ReceiptDetail';
import ReceiptList, { type ReceiptItem } from '@/components/today/ReceiptList';
import ReceiptsHeader from '@/components/today/ReceiptsHeader';
import TodayEmptyState from '@/components/today/TodayEmptyState';
import { profile } from '@/constants/icons';
import { useAuth } from '@/context/auth';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { SalesRepo, StoresRepo, UsersRepo, type PaymentMethod, getDb } from '@/db';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type ViewMode = 'today-list' | 'filter-panel' | 'filter-list' | 'receipt-detail';
type ReceiptSource = 'today' | 'old';
type PaymentFilter = 'all' | PaymentMethod;
type PickerTarget = 'from' | 'to' | null;

const filterOptions: FilterOption[] = [
  { key: 'all', label: 'All' },
  { key: 'cash', label: 'Cash' },
  { key: 'debit_card', label: 'Debit Card' },
  { key: 'credit_card', label: 'Credit Card' },
  { key: 'e_wallet', label: 'E-Wallet' },
];

const formatDateOnly = (value: Date) => {
  const yyyy = value.getFullYear();
  const mm = String(value.getMonth() + 1).padStart(2, '0');
  const dd = String(value.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};
const formatDateLabel = (value: Date) =>
  value.toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' });

const formatPaymentLabel = (method: PaymentMethod) => {
  if (method === 'debit_card') return 'Debit Card';
  if (method === 'credit_card') return 'Credit Card';
  if (method === 'e_wallet') return 'E-Wallet';
  return 'Cash';
};

const toReceiptItem = (row: {
  id: number;
  receipt_no: string;
  customer_name: string | null;
  payment_method: PaymentMethod;
  net_total: number;
  sold_at: string | null;
}): ReceiptItem => {
  const soldAt = row.sold_at ? new Date(row.sold_at) : new Date();
  return {
    id: String(row.id),
    code: `OR-${row.receipt_no}`,
    customer: `${row.customer_name ?? 'Walk-in Customer'} by ${formatPaymentLabel(row.payment_method)}`,
    time: soldAt.toLocaleString('en-PH', {
      timeZone: 'Asia/Manila',
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }),
    amount: `P${Number(row.net_total ?? 0).toFixed(2)}`,
  };
};

const Today = () => {
  const { user } = useAuth();
  const [view, setView] = useState<ViewMode>('today-list');
  const [filterKey, setFilterKey] = useState<PaymentFilter>('all');
  const [todayReceipts, setTodayReceipts] = useState<ReceiptItem[]>([]);
  const [rangeReceipts, setRangeReceipts] = useState<ReceiptItem[]>([]);
  const [selectedSource, setSelectedSource] = useState<ReceiptSource>('today');
  const [receipt, setReceipt] = useState<ReceiptDetailData | null>(null);
  const [isReceiptLoading, setIsReceiptLoading] = useState(false);
  const [isVoiding, setIsVoiding] = useState(false);
  const [showAdminPasswordModal, setShowAdminPasswordModal] = useState(false);
  const [showVoidConfirmModal, setShowVoidConfirmModal] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [voidError, setVoidError] = useState<string | null>(null);
  const [isVerifyingAdmin, setIsVerifyingAdmin] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<PickerTarget>(null);

  const todayDate = useMemo(() => new Date(), []);
  const [fromDate, setFromDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d;
  });
  const [toDate, setToDate] = useState(() => new Date());

  const todayKey = formatDateOnly(todayDate);
  const fromKey = formatDateOnly(fromDate);
  const toKey = formatDateOnly(toDate);

  const loadReceipts = useCallback(async () => {
    const db = await getDb();
    const storeId = await StoresRepo.getDefaultId(db);

    const todayRows = await SalesRepo.listReceipts(db, {
      storeId,
      dateFrom: todayKey,
      dateTo: todayKey,
      paymentMethod: filterKey,
      limit: 100,
    });

    const startKey = fromKey <= toKey ? fromKey : toKey;
    const endKey = fromKey <= toKey ? toKey : fromKey;
    const previousRows = await SalesRepo.listReceipts(db, {
      storeId,
      dateFrom: startKey,
      dateTo: endKey,
      paymentMethod: filterKey,
      limit: 200,
    });

    setTodayReceipts(todayRows.map(toReceiptItem));
    setRangeReceipts(previousRows.map(toReceiptItem));
  }, [filterKey, fromKey, toKey, todayKey]);

  const loadReceiptDetail = useCallback(async (saleId: number) => {
    const db = await getDb();
    const storeId = await StoresRepo.getDefaultId(db);
    const detail = await SalesRepo.getReceiptDetail(db, saleId, storeId);
    if (!detail) {
      setReceipt(null);
      return;
    }

    setReceipt({
      saleId: detail.sale.id,
      receiptNo: detail.sale.receipt_no,
      status: detail.sale.status,
      soldAt: detail.sale.sold_at,
      subtotal: Number(detail.sale.subtotal ?? 0),
      discountType: detail.sale.discount_type,
      discountValue: detail.sale.discount_value,
      discountAmount: Number(detail.sale.discount_amount ?? 0),
      netTotal: Number(detail.sale.net_total ?? 0),
      amountTendered: Number(detail.sale.amount_tendered ?? 0),
      changeAmount: Number(detail.sale.change_amount ?? 0),
      vatableSales: Number(detail.sale.vatable_sales ?? 0),
      vatAmount: Number(detail.sale.vat_amount ?? 0),
      vatExemptSales: Number(detail.sale.vat_exempt_sales ?? 0),
      paymentMethod: detail.sale.payment_method,
      storeName: detail.sale.store_name ?? 'Store',
      storeAddress: detail.sale.store_address ?? 'N/A',
      storeTin: detail.sale.store_tin ?? 'N/A',
      storePhone: detail.sale.store_phone ?? 'N/A',
      customerName: detail.sale.customer_name ?? 'Walk-in Customer',
      customerAddress: detail.sale.customer_address ?? 'N/A',
      customerTin: detail.sale.customer_tin ?? 'N/A',
      customerBusinessStyle: detail.sale.customer_business_style ?? 'N/A',
      cashierName: detail.sale.cashier_name ?? 'N/A',
      items: detail.items.map((item) => ({
        id: item.id,
        itemName: item.item_name,
        itemBarcode: item.item_barcode,
        qty: Number(item.qty),
        unitPrice: Number(item.unit_price),
        lineTotal: Number(item.net_sales),
      })),
    });
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadReceipts().catch(console.error);
    }, [loadReceipts]),
  );

  const openReceipt = (item: ReceiptItem, source: ReceiptSource) => {
    const saleId = Number.parseInt(item.id, 10);
    if (!Number.isFinite(saleId) || saleId <= 0) return;
    setSelectedSource(source);
    setReceipt(null);
    setIsReceiptLoading(true);
    setView('receipt-detail');
    loadReceiptDetail(saleId)
      .catch(console.error)
      .finally(() => setIsReceiptLoading(false));
  };

  const openVoidPasswordModal = useCallback(() => {
    if (!receipt || receipt.status === 'void' || isVoiding) return;
    setVoidError(null);
    setAdminPassword('');
    setShowVoidConfirmModal(false);
    setShowAdminPasswordModal(true);
  }, [isVoiding, receipt]);

  const verifyAdministratorPassword = useCallback(async () => {
    if (!receipt || isVerifyingAdmin) return;
    const password = adminPassword;
    if (!password) {
      setVoidError('Administrator password is required.');
      return;
    }

    setIsVerifyingAdmin(true);
    try {
      const db = await getDb();
      const storeId = await StoresRepo.getDefaultId(db);
      const isValid = await UsersRepo.verifyAdministratorPassword(db, storeId, password);
      if (!isValid) {
        setVoidError('Invalid administrator password.');
        return;
      }
      setVoidError(null);
      setShowAdminPasswordModal(false);
      setShowVoidConfirmModal(true);
    } catch (error) {
      console.error(error);
      setVoidError('Unable to verify administrator password.');
    } finally {
      setIsVerifyingAdmin(false);
    }
  }, [adminPassword, isVerifyingAdmin, receipt]);

  const handleVoidSale = useCallback(async () => {
    if (!receipt || isVoiding) return;
    setIsVoiding(true);
    try {
      const db = await getDb();
      const storeId = await StoresRepo.getDefaultId(db);
      const currentUserId = Number(user?.id ?? 0);
      const voidedBy =
        currentUserId > 0 ? currentUserId : await UsersRepo.getDefaultCashierId(db, storeId);

      await SalesRepo.voidSale(db, {
        saleId: receipt.saleId,
        storeId,
        voidedBy,
      });

      setShowVoidConfirmModal(false);
      await Promise.all([loadReceipts(), loadReceiptDetail(receipt.saleId)]);
    } catch (error) {
      console.error(error);
      Alert.alert(
        'Unable to void transaction',
        error instanceof Error ? error.message : 'Please try again.',
      );
    } finally {
      setIsVoiding(false);
    }
  }, [isVoiding, loadReceiptDetail, loadReceipts, receipt, user?.id]);

  const showTodayLayout = view === 'today-list';
  const showReceiptsLayout = view === 'filter-panel' || view === 'filter-list';

  return (
    <SafeAreaView className="flex-1 bg-custom-gray-input">
      <View className="flex-1">
        {showTodayLayout ? (
          <AppHeader
            leftSlot={<MaterialIcons name="menu" size={24} color="white" />}
            rightSlot={
              <Image source={profile} className="h-12 w-12 rounded-full" resizeMode="contain" />
            }
          />
        ) : null}

        {showReceiptsLayout ? (
          <ReceiptsHeader
            onBack={() => setView('today-list')}
            rightSlot={<MaterialIcons name="notifications-none" size={18} color="#6b7280" />}
          />
        ) : null}

        {showTodayLayout ? <OldReceiptsButton onPress={() => setView('filter-list')} /> : null}

        {view === 'today-list' ? (
          todayReceipts.length === 0 ? (
            <TodayEmptyState title="No Receipts Today" subtitle="No completed sales for today." />
          ) : (
            <ReceiptList data={todayReceipts} onSelect={(item) => openReceipt(item, 'today')} />
          )
        ) : null}

        {showReceiptsLayout ? (
          <View className="bg-white px-4 py-2">
            <View className="flex-row gap-2">
              <Pressable
                onPress={() => setPickerTarget('from')}
                className="flex-1 rounded-md bg-custom-green px-3 py-2"
              >
                <Text className="text-[10px] uppercase text-green-100">From</Text>
                <Text className="font-poppins-medium text-xs text-white">
                  {formatDateLabel(fromDate)}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setPickerTarget('to')}
                className="flex-1 rounded-md bg-custom-green px-3 py-2"
              >
                <Text className="text-[10px] uppercase text-green-100">To</Text>
                <Text className="font-poppins-medium text-xs text-white">
                  {formatDateLabel(toDate)}
                </Text>
              </Pressable>
            </View>
            {pickerTarget ? (
              <DateTimePicker
                value={pickerTarget === 'from' ? fromDate : toDate}
                mode="date"
                display="default"
                onChange={(event, selectedDate) => {
                  setPickerTarget(null);
                  if (!selectedDate) return;
                  if (pickerTarget === 'from') setFromDate(selectedDate);
                  if (pickerTarget === 'to') setToDate(selectedDate);
                }}
              />
            ) : null}
          </View>
        ) : null}

        {view === 'filter-panel' ? (
          <FilterPanel
            options={filterOptions}
            selectedKey={filterKey}
            onSelect={(key) => setFilterKey(key as PaymentFilter)}
          />
        ) : null}

        {view === 'filter-list' ? (
          <View className="flex-1">
            {rangeReceipts.length === 0 ? (
              <TodayEmptyState
                title="No Receipts in Selected Dates"
                subtitle="No receipts matched the selected date range / filter."
              />
            ) : (
              <ReceiptList data={rangeReceipts} onSelect={(item) => openReceipt(item, 'old')} />
            )}
            <Pressable
              onPress={() => loadReceipts().catch(console.error)}
              className="mx-6 mt-4 rounded-full border border-gray-300 bg-white py-2"
            >
              <Text className="text-center font-poppins-medium text-[11px] text-gray-700">
                REFRESH
              </Text>
            </Pressable>
          </View>
        ) : null}

        {view === 'receipt-detail' ? (
          <ReceiptDetail
            receipt={receipt}
            isLoading={isReceiptLoading}
            isVoiding={isVoiding}
            onBack={() => setView(selectedSource === 'old' ? 'filter-list' : 'today-list')}
            onReturn={() => setView(selectedSource === 'old' ? 'filter-list' : 'today-list')}
            onVoid={openVoidPasswordModal}
          />
        ) : null}

        {showReceiptsLayout ? (
          <FilterPill
            label={`FILTER: ${filterKey.toUpperCase()}`}
            onPress={() => setView(view === 'filter-panel' ? 'filter-list' : 'filter-panel')}
          />
        ) : null}

        {view !== 'receipt-detail' ? <NavbarBottom /> : null}

        <Modal
          transparent
          visible={showAdminPasswordModal}
          animationType="fade"
          onRequestClose={() => {
            if (isVerifyingAdmin) return;
            setShowAdminPasswordModal(false);
          }}
        >
          <View className="flex-1 items-center justify-center bg-black/40 px-6">
            <View className="w-full rounded-xl bg-white p-4">
              <Text className="text-sm font-semibold text-gray-900">Admin Password Required</Text>
              <Text className="mt-1 text-xs text-gray-600">
                Enter administrator password to continue void transaction.
              </Text>
              <TextInput
                value={adminPassword}
                onChangeText={(value) => {
                  setAdminPassword(value);
                  if (voidError) setVoidError(null);
                }}
                secureTextEntry
                editable={!isVerifyingAdmin}
                placeholder="Administrator password"
                placeholderTextColor="#94a3b8"
                className="mt-3 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900"
              />
              {voidError ? <Text className="mt-2 text-xs text-red-600">{voidError}</Text> : null}
              <View className="mt-3 flex-row justify-end gap-2">
                <Pressable
                  onPress={() => setShowAdminPasswordModal(false)}
                  disabled={isVerifyingAdmin}
                  className="rounded-lg border border-gray-300 px-3 py-2"
                >
                  <Text className="text-xs font-semibold text-gray-700">Close</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    verifyAdministratorPassword().catch(console.error);
                  }}
                  disabled={isVerifyingAdmin}
                  className={`rounded-lg px-3 py-2 ${isVerifyingAdmin ? 'bg-gray-300' : 'bg-red-500'}`}
                >
                  {isVerifyingAdmin ? (
                    <View className="flex-row items-center gap-1">
                      <ActivityIndicator size="small" color="#ffffff" />
                      <Text className="text-xs font-semibold text-white">Verifying...</Text>
                    </View>
                  ) : (
                    <Text className="text-xs font-semibold text-white">Verify</Text>
                  )}
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>

        <Modal
          transparent
          visible={showVoidConfirmModal}
          animationType="fade"
          onRequestClose={() => {
            if (isVoiding) return;
            setShowVoidConfirmModal(false);
          }}
        >
          <View className="flex-1 items-center justify-center bg-black/40 px-6">
            <View className="w-full rounded-xl bg-white p-4">
              <Text className="text-sm font-semibold text-gray-900">Void Transaction</Text>
              <Text className="mt-1 text-xs text-gray-600">
                Are you sure you want to void this transaction?
              </Text>
              <View className="mt-3 flex-row justify-end gap-2">
                <Pressable
                  onPress={() => setShowVoidConfirmModal(false)}
                  disabled={isVoiding}
                  className="rounded-lg border border-gray-300 px-3 py-2"
                >
                  <Text className="text-xs font-semibold text-gray-700">No</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    handleVoidSale().catch(console.error);
                  }}
                  disabled={isVoiding}
                  className={`rounded-lg px-3 py-2 ${isVoiding ? 'bg-gray-300' : 'bg-red-600'}`}
                >
                  <Text className="text-xs font-semibold text-white">
                    {isVoiding ? 'Voiding...' : 'Yes, Void'}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      </View>
    </SafeAreaView>
  );
};

export default Today;
