import HeaderName from '@/components/header/HeaderName';
import { InventoryRepo, ItemsRepo, StoresRepo, UsersRepo, getDb } from '@/db';
import { useFocusEffect } from '@react-navigation/native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type ItemRow = {
  id: number;
  name: string;
  category_id: number;
  category_name: string;
  stock_qty: number;
  cost_price: number;
  selling_price: number;
};

type DraftOutgoingLine = {
  item_id: number;
  item_name: string;
  category_name: string;
  stock_qty: number;
  qty: string;
  cost: string;
  selling_price: string;
};

type OutgoingTransactionSummary = {
  id_number: string;
  purpose: 'pull_out' | 'adjustment';
  line_count: number;
  total_qty: number;
  total_cost_amount: number;
  total_selling_amount: number;
  latest_created_at: string;
  remarks: string | null;
};

type OutgoingTransactionItem = {
  id: number;
  id_number: string | null;
  purpose: 'pull_out' | 'adjustment';
  remarks: string | null;
  item_id: number;
  item_name: string;
  category_name: string;
  qty: number;
  cost: number;
  selling_price: number;
  created_at: string;
};

const toNumber = (value: string) => {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const formatMoney = (value: number) => `P${Number(value ?? 0).toFixed(2)}`;

const formatOutgoingNo = (value: string) => {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return `OUT-${value}`;
  return `OUT-${String(parsed).padStart(6, '0')}`;
};

const OutgoingItemsScreen = () => {
  const router = useRouter();

  const [purpose, setPurpose] = useState<'pull_out' | 'adjustment'>('pull_out');
  const [remarks, setRemarks] = useState('');
  const [nextOutgoingNumber, setNextOutgoingNumber] = useState(1);

  const [allItems, setAllItems] = useState<ItemRow[]>([]);
  const [draftLines, setDraftLines] = useState<DraftOutgoingLine[]>([]);
  const [summaries, setSummaries] = useState<OutgoingTransactionSummary[]>([]);

  const [isSaving, setIsSaving] = useState(false);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerCategoryId, setPickerCategoryId] = useState('all');
  const [selectedPickerItems, setSelectedPickerItems] = useState<Record<number, boolean>>({});

  const [detailVisible, setDetailVisible] = useState(false);
  const [detailTitle, setDetailTitle] = useState('');
  const [detailRows, setDetailRows] = useState<OutgoingTransactionItem[]>([]);

  const categories = useMemo(() => {
    const map = new Map<number, string>();
    for (const item of allItems) {
      map.set(item.category_id, item.category_name);
    }
    return [
      { id: 'all', name: 'All' },
      ...Array.from(map.entries())
        .map(([id, name]) => ({ id: String(id), name }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    ];
  }, [allItems]);

  const filteredPickerItems = useMemo(() => {
    const query = pickerSearch.trim().toLowerCase();
    return allItems.filter((item) => {
      const categoryMatch =
        pickerCategoryId === 'all' || String(item.category_id) === pickerCategoryId;
      const queryMatch =
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.category_name.toLowerCase().includes(query);
      return categoryMatch && queryMatch;
    });
  }, [allItems, pickerCategoryId, pickerSearch]);

  const selectedPickerCount = useMemo(
    () => Object.values(selectedPickerItems).filter(Boolean).length,
    [selectedPickerItems],
  );

  const canSave = useMemo(() => {
    if (isSaving || draftLines.length === 0) return false;
    return draftLines.every((line) => {
      const qty = toNumber(line.qty);
      return qty > 0 && qty <= Number(line.stock_qty ?? 0);
    });
  }, [draftLines, isSaving]);

  const loadData = useCallback(async () => {
    const db = await getDb();
    const storeId = await StoresRepo.getDefaultId(db);

    const [itemRows, summariesRows, nextNo] = await Promise.all([
      ItemsRepo.listByStore(db, storeId),
      InventoryRepo.listOutgoingTransactionSummaries(db, storeId, 100),
      InventoryRepo.getNextOutgoingNumber(db, storeId),
    ]);

    setAllItems(itemRows as ItemRow[]);
    setSummaries(summariesRows as OutgoingTransactionSummary[]);
    setNextOutgoingNumber(nextNo);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData().catch(console.error);
    }, [loadData]),
  );

  const handleTogglePickerItem = (itemId: number) => {
    setSelectedPickerItems((prev) => ({
      ...prev,
      [itemId]: !prev[itemId],
    }));
  };

  const handleAddSelectedItems = () => {
    const selectedIds = Object.entries(selectedPickerItems)
      .filter(([, checked]) => checked)
      .map(([id]) => Number(id));

    if (selectedIds.length === 0) {
      setPickerVisible(false);
      return;
    }

    setDraftLines((prev) => {
      const byId = new Map(prev.map((line) => [line.item_id, line]));
      for (const id of selectedIds) {
        const item = allItems.find((row) => row.id === id);
        if (!item) continue;
        if (byId.has(id)) continue;
        byId.set(id, {
          item_id: item.id,
          item_name: item.name,
          category_name: item.category_name,
          stock_qty: Number(item.stock_qty ?? 0),
          qty: '1',
          cost: String(Number(item.cost_price ?? 0)),
          selling_price: String(Number(item.selling_price ?? 0)),
        });
      }
      return Array.from(byId.values());
    });

    setSelectedPickerItems({});
    setPickerSearch('');
    setPickerCategoryId('all');
    setPickerVisible(false);
  };

  const handleUpdateDraftLineQty = (itemId: number, value: string) => {
    setDraftLines((prev) =>
      prev.map((line) => (line.item_id === itemId ? { ...line, qty: value } : line)),
    );
  };

  const handleRemoveDraftLine = (itemId: number) => {
    setDraftLines((prev) => prev.filter((line) => line.item_id !== itemId));
  };

  const handleCancelDraft = () => {
    setDraftLines([]);
    setRemarks('');
    setSelectedPickerItems({});
    setPickerSearch('');
    setPickerCategoryId('all');
  };

  const handleSaveOutgoing = () => {
    if (!canSave) return;

    setIsSaving(true);
    (async () => {
      const db = await getDb();
      const storeId = await StoresRepo.getDefaultId(db);
      const cashierId = await UsersRepo.getDefaultCashierId(db, storeId);

      const outgoingNo = String(nextOutgoingNumber);

      await InventoryRepo.addOutgoingBatch(db, {
        store_id: storeId,
        created_by: cashierId,
        purpose,
        id_number: outgoingNo,
        remarks: remarks.trim() || null,
        items: draftLines
          .map((line) => ({
            item_id: line.item_id,
            qty: toNumber(line.qty),
            cost: toNumber(line.cost),
            selling_price: toNumber(line.selling_price),
          }))
          .filter((line) => line.qty > 0),
      });

      handleCancelDraft();
      await loadData();
    })()
      .catch(console.error)
      .finally(() => setIsSaving(false));
  };

  const handleOpenSummaryDetail = (summary: OutgoingTransactionSummary) => {
    (async () => {
      const db = await getDb();
      const storeId = await StoresRepo.getDefaultId(db);
      const rows = await InventoryRepo.listOutgoingTransactionItems(db, storeId, summary.id_number);
      setDetailRows(rows as OutgoingTransactionItem[]);
      setDetailTitle(`${formatOutgoingNo(summary.id_number)} - ${summary.purpose}`);
      setDetailVisible(true);
    })().catch(console.error);
  };

  return (
    <SafeAreaView className="flex-1 bg-custom-gray-input">
      <HeaderName title="Outgoing Items" onBack={() => router.push('/(tabs)/more')} />

      <ScrollView className="flex-1 px-4 py-3" contentContainerClassName="pb-10">
        <View className="mb-3 rounded-xl border border-orange-200 bg-orange-50 p-3">
          <Text className="text-xs font-semibold uppercase text-orange-800">Outgoing Summary</Text>
          <Text className="mt-1 text-[12px] text-orange-900">{`Transactions: ${summaries.length}`}</Text>
          <Text className="mt-1 text-[12px] text-orange-900">{`Outgoing No: ${formatOutgoingNo(String(nextOutgoingNumber))}`}</Text>
        </View>

        <View className="rounded-xl border border-gray-200 bg-white p-3">
          <Text className="mb-2 text-xs font-semibold uppercase text-gray-600">
            Outgoing Transaction
          </Text>

          <Text className="mb-1 text-[11px] font-semibold uppercase text-gray-500">Purpose</Text>
          <View className="mb-2 flex-row gap-2">
            <Pressable
              onPress={() => setPurpose('pull_out')}
              className={`rounded-full px-3 py-1.5 ${
                purpose === 'pull_out' ? 'bg-custom-green' : 'bg-gray-200'
              }`}
            >
              <Text
                className={`text-xs ${purpose === 'pull_out' ? 'text-white' : 'text-gray-700'}`}
              >
                Pull Out
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setPurpose('adjustment')}
              className={`rounded-full px-3 py-1.5 ${
                purpose === 'adjustment' ? 'bg-custom-green' : 'bg-gray-200'
              }`}
            >
              <Text
                className={`text-xs ${purpose === 'adjustment' ? 'text-white' : 'text-gray-700'}`}
              >
                Adjustment
              </Text>
            </Pressable>
          </View>

          <Text className="mb-1 text-[11px] font-semibold uppercase text-gray-500">
            Outgoing Number
          </Text>
          <View className="mb-2 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
            <Text className="text-xs text-gray-700">
              {formatOutgoingNo(String(nextOutgoingNumber))}
            </Text>
          </View>

          <Text className="mb-1 text-[11px] font-semibold uppercase text-gray-500">Items</Text>
          <Pressable
            onPress={() => setPickerVisible(true)}
            className="mb-2 rounded-lg border border-custom-green bg-green-50 px-3 py-2"
          >
            <Text className="text-center text-xs font-semibold text-green-700">Select Items</Text>
          </Pressable>

          {draftLines.length === 0 ? (
            <View className="mb-2 rounded-lg border border-gray-200 bg-gray-50 p-3">
              <Text className="text-xs text-gray-500">No items selected yet.</Text>
            </View>
          ) : (
            <View className="mb-2 gap-2">
              {draftLines.map((line) => {
                const qty = toNumber(line.qty);
                const insufficient = qty > Number(line.stock_qty ?? 0);
                return (
                  <View
                    key={`draft-${line.item_id}`}
                    className="rounded-lg border border-gray-200 bg-white p-3"
                  >
                    <View className="flex-row items-center justify-between">
                      <View className="flex-1 pr-2">
                        <Text className="text-xs font-semibold text-gray-900">
                          {line.item_name}
                        </Text>
                        <Text className="text-[11px] text-gray-500">{line.category_name}</Text>
                        <Text className="text-[11px] text-gray-500">{`Available Stock: ${line.stock_qty}`}</Text>
                      </View>
                      <Pressable onPress={() => handleRemoveDraftLine(line.item_id)}>
                        <Text className="text-xs font-semibold text-red-500">Remove</Text>
                      </Pressable>
                    </View>

                    <View className="mt-2 flex-row gap-2">
                      <View className="flex-1">
                        <Text className="mb-1 text-[10px] uppercase text-gray-400">Qty</Text>
                        <TextInput
                          value={line.qty}
                          onChangeText={(value) => handleUpdateDraftLineQty(line.item_id, value)}
                          keyboardType="decimal-pad"
                          className={`rounded-md border px-2 py-1 text-xs ${
                            insufficient
                              ? 'border-red-300 text-red-600'
                              : 'border-gray-200 text-gray-900'
                          }`}
                        />
                      </View>
                      <View className="flex-1">
                        <Text className="mb-1 text-[10px] uppercase text-gray-400">Cost</Text>
                        <View className="rounded-md border border-gray-200 bg-gray-50 px-2 py-1">
                          <Text className="text-xs text-gray-700">
                            {formatMoney(toNumber(line.cost))}
                          </Text>
                        </View>
                      </View>
                      <View className="flex-1">
                        <Text className="mb-1 text-[10px] uppercase text-gray-400">Selling</Text>
                        <View className="rounded-md border border-gray-200 bg-gray-50 px-2 py-1">
                          <Text className="text-xs text-gray-700">
                            {formatMoney(toNumber(line.selling_price))}
                          </Text>
                        </View>
                      </View>
                    </View>

                    {insufficient ? (
                      <Text className="mt-1 text-[11px] text-red-500">
                        Quantity exceeds available stock.
                      </Text>
                    ) : null}
                  </View>
                );
              })}
            </View>
          )}

          <Text className="mb-1 mt-1 text-[11px] font-semibold uppercase text-gray-500">
            Remarks
          </Text>
          <TextInput
            value={remarks}
            onChangeText={setRemarks}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900"
            placeholder="Optional notes"
            placeholderTextColor="#94a3b8"
          />

          <View className="mt-3 flex-row gap-2">
            <Pressable
              onPress={handleSaveOutgoing}
              disabled={!canSave}
              className={`flex-1 rounded-lg py-2.5 ${canSave ? 'bg-custom-green' : 'bg-gray-300'}`}
            >
              <Text className="text-center text-xs font-semibold text-white">
                {isSaving ? 'Saving...' : 'Save Outgoing'}
              </Text>
            </Pressable>
            <Pressable
              onPress={handleCancelDraft}
              className="flex-1 rounded-lg border border-gray-300 bg-white py-2.5"
            >
              <Text className="text-center text-xs font-semibold text-gray-700">Cancel</Text>
            </Pressable>
          </View>
        </View>

        <View className="mt-3 gap-2">
          <Text className="text-xs font-semibold uppercase text-gray-500">
            Outgoing Transactions
          </Text>
          {summaries.map((row) => (
            <Pressable
              key={`outgoing-summary-${row.id_number}-${row.latest_created_at}`}
              onPress={() => handleOpenSummaryDetail(row)}
              className="rounded-xl border border-gray-200 bg-white p-3"
            >
              <View className="flex-row items-center justify-between">
                <Text className="text-xs font-semibold text-gray-900">
                  {formatOutgoingNo(row.id_number)}
                </Text>
                <Text className="text-[11px] text-gray-500">{row.purpose}</Text>
              </View>
              <Text className="mt-1 text-[11px] text-gray-700">
                {`Lines: ${row.line_count} | Qty: ${Number(row.total_qty)}`}
              </Text>
              <Text className="mt-1 text-[11px] text-gray-700">
                {`Cost: ${formatMoney(row.total_cost_amount)} | Sell: ${formatMoney(row.total_selling_amount)}`}
              </Text>
              <Text className="mt-1 text-[11px] text-gray-500">{row.latest_created_at}</Text>
              {row.remarks ? (
                <Text className="mt-1 text-[11px] text-gray-500">{row.remarks}</Text>
              ) : null}
            </Pressable>
          ))}
          {summaries.length === 0 ? (
            <View className="rounded-xl border border-gray-200 bg-white p-3">
              <Text className="text-xs text-gray-500">No outgoing transactions yet.</Text>
            </View>
          ) : null}
        </View>
      </ScrollView>

      <Modal
        transparent
        visible={pickerVisible}
        animationType="slide"
        onRequestClose={() => setPickerVisible(false)}
      >
        <View className="flex-1 justify-end bg-black/30">
          <Pressable className="absolute inset-0" onPress={() => setPickerVisible(false)} />
          <View className="max-h-[85%] rounded-t-2xl bg-white px-4 pb-5 pt-4">
            <Text className="text-sm font-semibold text-gray-900">Select Items</Text>

            <TextInput
              value={pickerSearch}
              onChangeText={setPickerSearch}
              placeholder="Search items"
              placeholderTextColor="#94a3b8"
              className="mt-3 rounded-lg border border-gray-200 px-3 py-2 text-xs text-gray-900"
            />

            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-2 mt-3">
              <View className="flex-row gap-2">
                {categories.map((category) => {
                  const active = category.id === pickerCategoryId;
                  return (
                    <Pressable
                      key={`picker-category-${category.id}`}
                      onPress={() => setPickerCategoryId(category.id)}
                      className={`rounded-full border px-3 py-1.5 ${
                        active ? 'border-custom-green bg-custom-green' : 'border-gray-300 bg-white'
                      }`}
                    >
                      <Text className={`text-xs ${active ? 'text-white' : 'text-gray-700'}`}>
                        {category.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>

            <ScrollView className="mb-3 max-h-80">
              {filteredPickerItems.map((item) => {
                const checked = Boolean(selectedPickerItems[item.id]);
                return (
                  <Pressable
                    key={`picker-item-${item.id}`}
                    onPress={() => handleTogglePickerItem(item.id)}
                    className="flex-row items-center justify-between border-b border-gray-100 py-3"
                  >
                    <View className="flex-1 pr-2">
                      <Text className="text-sm text-gray-900">{item.name}</Text>
                      <Text className="text-[11px] text-gray-500">{item.category_name}</Text>
                      <Text className="text-[11px] text-gray-500">
                        {`Stock ${Number(item.stock_qty)} | Cost ${formatMoney(item.cost_price)} | Sell ${formatMoney(item.selling_price)}`}
                      </Text>
                    </View>
                    <MaterialIcons
                      name={checked ? 'check-box' : 'check-box-outline-blank'}
                      size={22}
                      color={checked ? '#00B140' : '#9ca3af'}
                    />
                  </Pressable>
                );
              })}
              {filteredPickerItems.length === 0 ? (
                <View className="py-4">
                  <Text className="text-xs text-gray-500">No items found.</Text>
                </View>
              ) : null}
            </ScrollView>

            <View className="flex-row gap-2">
              <Pressable
                onPress={handleAddSelectedItems}
                className="flex-1 rounded-lg bg-custom-green py-2.5"
              >
                <Text className="text-center text-xs font-semibold text-white">
                  {`Add Selected Items (${selectedPickerCount})`}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setPickerVisible(false)}
                className="flex-1 rounded-lg border border-gray-300 bg-white py-2.5"
              >
                <Text className="text-center text-xs font-semibold text-gray-700">Close</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        transparent
        visible={detailVisible}
        animationType="slide"
        onRequestClose={() => setDetailVisible(false)}
      >
        <View className="flex-1 justify-end bg-black/30">
          <Pressable className="absolute inset-0" onPress={() => setDetailVisible(false)} />
          <View className="max-h-[80%] rounded-t-2xl bg-white px-4 pb-5 pt-4">
            <Text className="text-sm font-semibold text-gray-900">
              {detailTitle || 'Outgoing Details'}
            </Text>

            <ScrollView className="mt-3">
              {detailRows.map((row) => (
                <View key={`detail-${row.id}`} className="border-b border-gray-100 py-2">
                  <Text className="text-xs font-semibold text-gray-900">{row.item_name}</Text>
                  <Text className="text-[11px] text-gray-500">{row.category_name}</Text>
                  <Text className="mt-1 text-[11px] text-gray-700">
                    {`Qty: ${row.qty} | Cost: ${formatMoney(row.cost)} | Sell: ${formatMoney(row.selling_price)}`}
                  </Text>
                </View>
              ))}
              {detailRows.length === 0 ? (
                <Text className="py-4 text-xs text-gray-500">No transaction details found.</Text>
              ) : null}
            </ScrollView>

            <Pressable
              onPress={() => setDetailVisible(false)}
              className="mt-3 rounded-lg border border-gray-300 bg-white py-2.5"
            >
              <Text className="text-center text-xs font-semibold text-gray-700">Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

export default OutgoingItemsScreen;
