import { Tabs, Redirect } from 'expo-router';
import { useAuth } from '@/context/auth';

export default function TabsLayout() {
  const { user } = useAuth();
  if (!user) return <Redirect href="/(auth)/SignIn" />;

  return (
    <Tabs screenOptions={{ headerShown: false, tabBarStyle: { display: 'none' } }}>
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="reports/index" options={{ title: 'Reports' }} />
      <Tabs.Screen name="today/index" options={{ title: 'Today' }} />
      <Tabs.Screen name="counter" options={{ title: 'Counter' }} />
      <Tabs.Screen name="items/index" options={{ title: 'Items' }} />
      <Tabs.Screen name="items/addItem" options={{ title: 'AddItem' }} />
      <Tabs.Screen name="category/index" options={{ title: 'Category' }} />
      <Tabs.Screen name="category/addCategory" options={{ title: 'Addcategory' }} />
      <Tabs.Screen name="more/index" options={{ title: 'More' }} />
      <Tabs.Screen name="more/change-date" options={{ title: 'ChangeDate', href: null }} />
      <Tabs.Screen name="more/db-debug" options={{ title: 'DbDebug', href: null }} />
      <Tabs.Screen name="more/db-zap" options={{ title: 'DbZap', href: null }} />
      <Tabs.Screen
        name="more/sales-reading/index"
        options={{ title: 'SalesReading', href: null }}
      />
      <Tabs.Screen
        name="more/sales-reading/tender-declaration"
        options={{ title: 'TenderDeclaration', href: null }}
      />
      <Tabs.Screen
        name="more/sales-reading/x-reading"
        options={{ title: 'XReading', href: null }}
      />
      <Tabs.Screen
        name="more/sales-reading/z-reading"
        options={{ title: 'ZReading', href: null }}
      />
      <Tabs.Screen
        name="more/sales-reading/receipts/index"
        options={{ title: 'SalesReadingReceipts', href: null }}
      />
      <Tabs.Screen
        name="more/sales-reading/receipts/[entryType]/[entryId]"
        options={{ title: 'SalesReadingReceiptDetail', href: null }}
      />
      <Tabs.Screen name="more/inventory/index" options={{ title: 'Inventory', href: null }} />
      <Tabs.Screen
        name="more/inventory/incoming-items"
        options={{ title: 'IncomingItems', href: null }}
      />
      <Tabs.Screen
        name="more/inventory/outgoing-items"
        options={{ title: 'OutgoingItems', href: null }}
      />
      <Tabs.Screen
        name="more/inventory/stock-movement"
        options={{ title: 'StockMovement', href: null }}
      />
      <Tabs.Screen
        name="more/reports/[reportType]"
        options={{ title: 'InventoryReports', href: null }}
      />
      <Tabs.Screen name="more/reports/sales" options={{ title: 'SalesReports', href: null }} />
      <Tabs.Screen name="more/settings/index" options={{ title: 'Settings', href: null }} />
      <Tabs.Screen
        name="more/settings/business-settings"
        options={{ title: 'BusinessSettings', href: null }}
      />
      <Tabs.Screen name="more/settings/users" options={{ title: 'UsersSettings', href: null }} />
      <Tabs.Screen name="more/settings/app-info" options={{ title: 'AppInfo', href: null }} />
    </Tabs>
  );
}
