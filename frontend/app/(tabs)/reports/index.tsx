import { View, Image } from 'react-native';
import AppHeader from '@/components/header/AppHeader';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { profile } from '@/constants/icons';
import NavbarBottom from '@/components/header/NavbarBottom';
import { useCallback, useMemo, useState } from 'react';
import ReportSummaryList, { type ReportItem } from '@/components/reports/ReportSummaryList';
import DateNavigator from '@/components/reports/DateNavigator';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SalesRepo, StoresRepo, getDb } from '@/db';
import { useFocusEffect } from '@react-navigation/native';

const formatDateKey = (value: Date) =>
  `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(
    value.getDate(),
  ).padStart(2, '0')}`;

const Reports = () => {
  const [date, setDate] = useState(new Date());
  const [items, setItems] = useState<ReportItem[]>([]);

  const businessDate = useMemo(() => formatDateKey(date), [date]);

  const loadReport = useCallback(async () => {
    const db = await getDb();
    const storeId = await StoresRepo.getDefaultId(db);
    const report = await SalesRepo.getDailyReport(db, storeId, businessDate);

    const rows: ReportItem[] = [
      { id: 'stocks', title: 'Stocks inquiry', value: `${report.stocksCount} Products` },
      { id: 'sales', title: 'Total sales', value: `P${report.totalSales.toFixed(2)}` },
      { id: 'profits', title: 'Profits', value: `P${report.profits.toFixed(2)}` },
      { id: 'top-stocks', title: 'Top stocks', value: report.topStockLabel },
      { id: 'top-category', title: 'Top category', value: report.topCategoryLabel },
      { id: 'sales-count', title: 'Sales', value: String(report.salesCount) },
      { id: 'payment', title: 'Payment modes', value: report.paymentBreakdownLabel },
      { id: 'avg-sales', title: 'Average sales', value: `P${report.averageSales.toFixed(2)}` },
      { id: 'sold-by', title: 'Sold by', value: report.soldByLabel },
    ];
    setItems(rows);
  }, [businessDate]);

  useFocusEffect(
    useCallback(() => {
      loadReport().catch(console.error);
    }, [loadReport]),
  );

  const onPrev = () => {
    const next = new Date(date);
    next.setDate(date.getDate() - 1);
    setDate(next);
  };

  const onNext = () => {
    const next = new Date(date);
    next.setDate(date.getDate() + 1);
    setDate(next);
  };

  return (
    <SafeAreaView className="flex-1">
      <View className="flex-1 bg-custom-gray-input pb-16">
        <AppHeader
          leftSlot={<MaterialIcons name="menu" size={24} color="white" />}
          rightSlot={
            <Image source={profile} className="h-12 w-12 rounded-full" resizeMode="contain" />
          }
        />
        <DateNavigator date={date} onPrev={onPrev} onNext={onNext} labelPrefix="Today" />

        <ReportSummaryList items={items} />

        <NavbarBottom />
      </View>
    </SafeAreaView>
  );
};

export default Reports;
