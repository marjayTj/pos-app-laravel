import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { CategoriesRepo, ItemsRepo, StoresRepo, type SellBy, getDb } from '@/db';
import DateTimePicker from '@react-native-community/datetimepicker';
import {
  BarcodeScanningResult,
  type BarcodeType,
  CameraView,
  useCameraPermissions,
} from 'expo-camera';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect } from '@react-navigation/native';
import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Image, Modal, Pressable, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type AddItemFormRecord = {
  id: number;
  categoryId: number;
  ItemName: string;
  barcode: string;
  stock: number;
  minStock: number | null;
  maxStock: number | null;
  expirationDate: string;
  price: number;
  costPrice: number;
  category: string;
  imageUri: string;
  sellBy: SellBy;
  fractionUnit: string;
};

type Props = {
  onSaved?: () => void;
  initialItem?: AddItemFormRecord | null;
};

type SellByMode = 'unit' | 'fraction';
type DropdownKey = 'category' | 'sellBy' | null;
type Option = { label: string; value: string };

const sellByOptions: Option[] = [
  { label: 'Sell by Unit', value: 'unit' },
  { label: 'Sell by Fraction', value: 'fraction' },
];

const BARCODE_TYPES: BarcodeType[] = [
  'ean13',
  'ean8',
  'upc_a',
  'upc_e',
  'code128',
  'code39',
  'codabar',
  'itf14',
  'qr',
];

const IMAGE_FOLDER = 'item-images';

type DropdownFieldProps = {
  label: string;
  value: string;
  placeholder: string;
  onPress: () => void;
  active?: boolean;
};

const DropdownField = ({
  label,
  value,
  placeholder,
  onPress,
  active = false,
}: DropdownFieldProps) => (
  <Pressable onPress={onPress} className="border-b border-gray-200 bg-white px-4 py-2">
    <View className="flex-row items-center justify-between">
      <View className="mr-3 flex-1 flex-row items-start">
        <MaterialIcons
          name="check-circle"
          size={20}
          color={active ? '#00b140' : '#9ca3af'}
          style={{ marginRight: 8, marginTop: 2 }}
        />
        <View className="flex-1">
          {label ? <Text className="text-[10px] text-gray-400">{label}</Text> : null}
          <Text className={`text-2xl ${value ? 'text-gray-700' : 'text-gray-400'}`}>
            {value || placeholder}
          </Text>
        </View>
      </View>
      <MaterialIcons name="keyboard-arrow-down" size={24} color="#6b7280" />
    </View>
  </Pressable>
);

type InputFieldProps = {
  label: string;
  value: string;
  placeholder: string;
  onChangeText: (value: string) => void;
  editable?: boolean;
  rightSlot?: ReactNode;
};

const InputField = ({
  label,
  value,
  placeholder,
  onChangeText,
  editable = true,
  rightSlot,
}: InputFieldProps) => (
  <View className="border-b border-gray-200 bg-white px-4 py-2">
    <View className="mr-3 flex-row items-start">
      <MaterialIcons
        name="check-circle"
        size={20}
        color={value ? '#00b140' : '#9ca3af'}
        style={{ marginRight: 8, marginTop: 2 }}
      />
      <View className="flex-1">
        {label ? <Text className="text-[10px] text-gray-400">{label}</Text> : null}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          editable={editable}
          placeholder={placeholder}
          placeholderTextColor="#9ca3af"
          className="text-2xl text-gray-700"
        />
      </View>
      {rightSlot ? <View className="ml-2 mt-2">{rightSlot}</View> : null}
    </View>
  </View>
);

type NumericFieldProps = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
};

const NumericField = ({ label, value, onChangeText }: NumericFieldProps) => (
  <View className="flex-1">
    <Text className="text-[10px] text-gray-400">{label}</Text>
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder="0.00"
      keyboardType="decimal-pad"
      className="mt-1 rounded-md border border-gray-200 bg-white px-2 py-1 text-lg text-gray-700"
    />
  </View>
);

const AddItem = ({ onSaved, initialItem = null }: Props) => {
  const insets = useSafeAreaInsets();
  const [openedDropdown, setOpenedDropdown] = useState<DropdownKey>(null);
  const [itemName, setItemName] = useState('');
  const [barcode, setBarcode] = useState('');
  const [category, setCategory] = useState('');
  const [imageUri, setImageUri] = useState('');
  const [sellBy, setSellBy] = useState<SellByMode>('unit');
  const [fractionUnit, setFractionUnit] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [minStock, setMinStock] = useState('');
  const [maxStock, setMaxStock] = useState('');
  const [expirationDate, setExpirationDate] = useState('');
  const [showExpirationPicker, setShowExpirationPicker] = useState(false);
  const [categoryOptions, setCategoryOptions] = useState<Option[]>([]);
  const [isBarcodeScannerOpen, setIsBarcodeScannerOpen] = useState(false);
  const [hasBarcodeScanned, setHasBarcodeScanned] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const isUpdateMode = Boolean(initialItem);
  const normalizedImageUri = imageUri.trim();

  const loadCategories = useCallback(async () => {
    const db = await getDb();
    const storeId = await StoresRepo.getDefaultId(db);
    const categories = await CategoriesRepo.listByStore(db, storeId);
    setCategoryOptions(
      categories.map((row) => ({
        label: row.name,
        value: String(row.id),
      })),
    );
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadCategories().catch(console.error);
    }, [loadCategories]),
  );

  useEffect(() => {
    if (!initialItem) return;
    setOpenedDropdown(null);
    setItemName(initialItem.ItemName);
    setBarcode(initialItem.barcode);
    setCategory(initialItem.category);
    setImageUri(initialItem.imageUri);
    setSellBy(initialItem.sellBy);
    setFractionUnit(initialItem.fractionUnit);
    setSellingPrice(String(initialItem.price));
    setCostPrice(String(initialItem.costPrice));
    setMinStock(initialItem.minStock == null ? '' : String(initialItem.minStock));
    setMaxStock(initialItem.maxStock == null ? '' : String(initialItem.maxStock));
    setExpirationDate(initialItem.expirationDate);
  }, [initialItem]);

  useEffect(() => {
    if (!isBarcodeScannerOpen) {
      setHasBarcodeScanned(false);
    }
  }, [isBarcodeScannerOpen]);

  const dropdownTitle = useMemo(() => {
    if (openedDropdown === 'category') return 'Select Category';
    if (openedDropdown === 'sellBy') return 'Select Sell By';
    return '';
  }, [openedDropdown]);

  const dropdownOptions: Option[] = useMemo(() => {
    if (openedDropdown === 'category') return categoryOptions;
    if (openedDropdown === 'sellBy') return sellByOptions;
    return [];
  }, [openedDropdown, categoryOptions]);

  const selectedDropdownValue = useMemo(() => {
    if (openedDropdown === 'category') return category;
    if (openedDropdown === 'sellBy')
      return sellBy === 'fraction' ? 'Sell by Fraction' : 'Sell by Unit';
    return '';
  }, [openedDropdown, category, sellBy]);

  const cameraPermissionLabel = useMemo(() => {
    if (cameraPermission == null) return 'Checking camera permission...';
    if (cameraPermission.granted) return '';
    if (cameraPermission.canAskAgain) return 'Allow camera access to scan barcodes.';
    return 'Camera permission is blocked. Enable it in app settings.';
  }, [cameraPermission]);

  const parseNumber = (value: string) => {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : 0;
  };
  const parseOptionalNumber = (value: string) => {
    if (!value.trim()) return null;
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : null;
  };
  const formatDateKey = (value: Date) =>
    `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(
      value.getDate(),
    ).padStart(2, '0')}`;
  const parseDateKey = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const parts = trimmed.split('-');
    if (parts.length !== 3) return null;
    const year = Number(parts[0]);
    const month = Number(parts[1]);
    const day = Number(parts[2]);
    if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null;
    const date = new Date(year, month - 1, day);
    if (Number.isNaN(date.getTime())) return null;
    return date;
  };

  const getImageExtension = (sourceUri: string) => {
    const normalized = sourceUri.split('?')[0] ?? sourceUri;
    const fromPath = normalized.match(/\.([a-zA-Z0-9]+)$/);
    const ext = fromPath?.[1]?.toLowerCase();
    return ext && ext.length <= 5 ? ext : 'jpg';
  };

  const ensureImageFolder = async () => {
    if (!FileSystem.documentDirectory) {
      throw new Error('App storage directory is unavailable.');
    }
    const folderUri = `${FileSystem.documentDirectory}${IMAGE_FOLDER}`;
    const info = await FileSystem.getInfoAsync(folderUri);
    if (!info.exists) {
      await FileSystem.makeDirectoryAsync(folderUri, { intermediates: true });
    }
    return folderUri;
  };

  const copyPickedImageToAppStorage = async (sourceUri: string) => {
    const folderUri = await ensureImageFolder();
    const extension = getImageExtension(sourceUri);
    const uniqueName = `item_${Date.now()}_${Math.random().toString(36).slice(2, 10)}.${extension}`;
    const destinationUri = `${folderUri}/${uniqueName}`;
    await FileSystem.copyAsync({ from: sourceUri, to: destinationUri });
    return destinationUri;
  };

  const handlePickImage = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permission needed', 'Please allow photo library access to pick an image.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.9,
      });
      if (result.canceled || !result.assets?.length) return;

      const pickedUri = String(result.assets[0]?.uri ?? '').trim();
      if (!pickedUri) {
        Alert.alert('Image error', 'No image was returned from the picker.');
        return;
      }

      const copiedUri = await copyPickedImageToAppStorage(pickedUri);
      setImageUri(copiedUri);
    } catch (error) {
      console.error(error);
      Alert.alert('Image error', 'Unable to pick and store image. Please try again.');
    }
  };

  const handleSelectOption = (option: Option) => {
    if (openedDropdown === 'category') setCategory(option.label);
    if (openedDropdown === 'sellBy') {
      const nextSellBy = option.value as SellByMode;
      setSellBy(nextSellBy);
      if (nextSellBy === 'unit') setFractionUnit('');
    }
    setOpenedDropdown(null);
  };

  const handleOpenBarcodeScanner = useCallback(async () => {
    if (cameraPermission?.granted) {
      setIsBarcodeScannerOpen(true);
      return;
    }
    const response = await requestCameraPermission();
    if (response.granted) {
      setIsBarcodeScannerOpen(true);
    }
  }, [cameraPermission?.granted, requestCameraPermission]);

  const handleBarcodeScanned = useCallback(
    ({ data }: BarcodeScanningResult) => {
      if (hasBarcodeScanned) return;
      const scanned = data.trim();
      if (!scanned) return;
      setHasBarcodeScanned(true);
      setBarcode(scanned);
      setIsBarcodeScannerOpen(false);
    },
    [hasBarcodeScanned],
  );

  const clearItems = () => {
    setOpenedDropdown(null);
    setItemName('');
    setBarcode('');
    setCategory('');
    setImageUri('');
    setSellBy('unit');
    setFractionUnit('');
    setSellingPrice('');
    setCostPrice('');
    setMinStock('');
    setMaxStock('');
    setExpirationDate('');
    setShowExpirationPicker(false);
    setIsBarcodeScannerOpen(false);
    setHasBarcodeScanned(false);
  };

  const handleSaveItem = () => {
    if (isSaving) return;
    if (!itemName.trim() || !category.trim()) return;

    const matchedCategory = categoryOptions.find(
      (option) => option.label.toLowerCase() === category.trim().toLowerCase(),
    );
    if (!matchedCategory) return;

    const categoryId = Number.parseInt(matchedCategory.value, 10);
    if (!Number.isFinite(categoryId) || categoryId <= 0) return;

    const resolvedPrice = parseNumber(sellingPrice);
    const resolvedCostPrice = costPrice.trim() ? parseNumber(costPrice) : resolvedPrice;
    const resolvedMinStock = parseOptionalNumber(minStock);
    const resolvedMaxStock = parseOptionalNumber(maxStock);
    const resolvedExpirationDate = expirationDate.trim() || null;

    setIsSaving(true);
    (async () => {
      const db = await getDb();
      const storeId = await StoresRepo.getDefaultId(db);

      if (isUpdateMode && initialItem) {
        await ItemsRepo.update(
          db,
          initialItem.id,
          {
            category_id: categoryId,
            name: itemName.trim(),
            barcode: barcode.trim() || null,
            image_uri: imageUri.trim() || null,
            sell_by: sellBy,
            fraction_unit: sellBy === 'fraction' ? fractionUnit.trim() || null : null,
            selling_price: resolvedPrice,
            cost_price: resolvedCostPrice,
            min_stock: resolvedMinStock,
            max_stock: resolvedMaxStock,
            expiration_date: resolvedExpirationDate,
          },
          storeId,
        );
      } else {
        await ItemsRepo.insert(db, {
          store_id: storeId,
          category_id: categoryId,
          name: itemName.trim(),
          barcode: barcode.trim() || null,
          image_uri: imageUri.trim() || null,
          sell_by: sellBy,
          fraction_unit: sellBy === 'fraction' ? fractionUnit.trim() || null : null,
          selling_price: resolvedPrice,
          cost_price: resolvedCostPrice,
          min_stock: resolvedMinStock,
          max_stock: resolvedMaxStock,
          expiration_date: resolvedExpirationDate,
        });
      }
    })()
      .then(() => {
        clearItems();
        onSaved?.();
        Alert.alert(
          'Success',
          isUpdateMode ? 'Item updated successfully.' : 'Item saved successfully.',
        );
      })
      .catch((error) => {
        console.error(error);
        Alert.alert('Save failed', 'Unable to save item. Please try again.');
      })
      .finally(() => setIsSaving(false));
  };

  return (
    <View className="flex-1 bg-custom-gray-input pb-20">
      <InputField
        label="Item Name*"
        value={itemName}
        placeholder="Ex: Apple"
        onChangeText={setItemName}
      />

      <InputField
        label="Barcode"
        value={barcode}
        placeholder="Ex: 1234567890123"
        onChangeText={setBarcode}
        rightSlot={
          <Pressable
            onPress={() => {
              handleOpenBarcodeScanner().catch(console.error);
            }}
            className="h-10 w-10 items-center justify-center rounded-full border border-custom-green bg-white"
          >
            <MaterialIcons name="qr-code-scanner" size={20} color="#00b140" />
          </Pressable>
        }
      />

      <DropdownField
        label="Category*"
        value={category}
        placeholder="Select category"
        onPress={() => setOpenedDropdown('category')}
      />

      <View className="border-b border-gray-200 bg-white px-4 py-2">
        <View className="mr-3 flex-row items-start">
          <MaterialIcons
            name="check-circle"
            size={20}
            color={normalizedImageUri ? '#00b140' : '#9ca3af'}
            style={{ marginRight: 8, marginTop: 2 }}
          />
          <View className="flex-1">
            <Text className="text-[10px] text-gray-400">Product Image</Text>
            <View className="mt-2 flex-row items-center">
              <View className="h-20 w-20 overflow-hidden rounded-md border border-gray-200 bg-gray-100">
                {normalizedImageUri ? (
                  <Image
                    source={{ uri: normalizedImageUri }}
                    className="h-full w-full"
                    resizeMode="cover"
                  />
                ) : (
                  <View className="h-full w-full items-center justify-center">
                    <MaterialIcons name="image-not-supported" size={22} color="#9ca3af" />
                  </View>
                )}
              </View>
              <Pressable
                onPress={() => {
                  handlePickImage().catch(console.error);
                }}
                className="ml-3 rounded-md border border-custom-green px-3 py-2"
              >
                <Text className="text-xs font-semibold text-custom-green">
                  {normalizedImageUri ? 'Change Image' : 'Pick Image'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>

      <DropdownField
        label=""
        value={sellBy === 'fraction' ? 'Sell by Fraction' : 'Sell by Unit'}
        placeholder="Select sell type"
        onPress={() => setOpenedDropdown('sellBy')}
        active
      />

      {sellBy === 'fraction' ? (
        <View className="border-b border-gray-200 bg-white px-4 py-2">
          <View className="ml-7">
            <Text className="text-[10px] text-gray-400">Fraction Unit*</Text>
            <TextInput
              value={fractionUnit}
              onChangeText={setFractionUnit}
              placeholder="Ex: kg, g, ml, pcs"
              placeholderTextColor="#9ca3af"
              className="mt-1 rounded-md border border-gray-200 bg-white px-3 py-2 text-lg text-gray-700"
            />
          </View>
        </View>
      ) : null}

      <View className="border-b border-gray-200 bg-white px-4 py-3">
        <View className="flex-row gap-2">
          <NumericField
            label="Selling Price*"
            value={sellingPrice}
            onChangeText={setSellingPrice}
          />
          <NumericField label="Cost Price*" value={costPrice} onChangeText={setCostPrice} />
        </View>
        <View className="mt-3 flex-row gap-2">
          <NumericField label="Min Stock" value={minStock} onChangeText={setMinStock} />
          <NumericField label="Max Stock" value={maxStock} onChangeText={setMaxStock} />
          <View className="flex-1">
            <Text className="text-[10px] text-gray-400">Expiration Date</Text>
            <Pressable
              onPress={() => setShowExpirationPicker(true)}
              className="mt-1 rounded-md border border-gray-200 bg-white px-2 py-1"
            >
              <Text className={`text-lg ${expirationDate ? 'text-gray-700' : 'text-gray-400'}`}>
                {expirationDate || 'Select date'}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>

      {showExpirationPicker ? (
        <DateTimePicker
          value={parseDateKey(expirationDate) ?? new Date()}
          mode="date"
          display="default"
          onChange={(_, selectedDate) => {
            setShowExpirationPicker(false);
            if (!selectedDate) return;
            setExpirationDate(formatDateKey(selectedDate));
          }}
        />
      ) : null}

      <View className="items-center pt-6">
        <Pressable
          onPress={handleSaveItem}
          disabled={!itemName.trim() || !category.trim() || isSaving}
          className={`h-10 w-48 items-center justify-center rounded-full ${
            itemName.trim() && category.trim() && !isSaving ? 'bg-custom-green' : 'bg-gray-300'
          }`}
        >
          <Text className="font-poppins-medium text-sm text-white">
            {isSaving ? 'Saving...' : isUpdateMode ? 'Update Item' : 'Save Item'}
          </Text>
        </Pressable>
      </View>

      <Modal
        visible={isBarcodeScannerOpen}
        animationType="slide"
        onRequestClose={() => setIsBarcodeScannerOpen(false)}
      >
        <View className="flex-1 bg-black">
          {cameraPermission?.granted ? (
            <View className="flex-1">
              <CameraView
                style={{ flex: 1 }}
                facing="back"
                onBarcodeScanned={hasBarcodeScanned ? undefined : handleBarcodeScanned}
                barcodeScannerSettings={{ barcodeTypes: BARCODE_TYPES }}
              />
              <View className="pointer-events-none absolute inset-0 items-center justify-center">
                <View className="h-36 w-72 rounded-xl border-2 border-white/85" />
              </View>
              <View
                className="absolute left-0 right-0 flex-row items-center justify-between px-4 pb-3"
                style={{ top: insets.top + 12 }}
              >
                <Text className="font-poppins-medium text-sm text-white">Scan Item Barcode</Text>
                <Pressable
                  onPress={() => setIsBarcodeScannerOpen(false)}
                  className="rounded-full bg-black/45 px-3 py-1.5"
                >
                  <Text className="text-[10px] font-semibold text-white">CLOSE</Text>
                </Pressable>
              </View>
              <View
                className="absolute bottom-0 left-0 right-0 px-4"
                style={{ paddingBottom: insets.bottom + 12 }}
              >
                <Text className="text-center text-xs text-white/85">
                  Point the camera at the barcode to fill the barcode field.
                </Text>
              </View>
            </View>
          ) : (
            <View className="flex-1 items-center justify-center px-6">
              <MaterialIcons name="photo-camera" size={32} color="#e5e7eb" />
              <Text className="mt-3 text-center text-sm text-white">{cameraPermissionLabel}</Text>
              {cameraPermission?.canAskAgain !== false ? (
                <Pressable
                  onPress={() => {
                    requestCameraPermission().catch(console.error);
                  }}
                  className="mt-4 rounded-full bg-custom-green px-5 py-2.5"
                >
                  <Text className="font-poppins-medium text-xs text-white">ALLOW CAMERA</Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={() => setIsBarcodeScannerOpen(false)}
                className="mt-3 rounded-full border border-gray-300 px-5 py-2.5"
              >
                <Text className="font-poppins-medium text-xs text-white">CLOSE</Text>
              </Pressable>
            </View>
          )}
        </View>
      </Modal>

      <Modal
        transparent
        animationType="fade"
        visible={openedDropdown !== null}
        onRequestClose={() => setOpenedDropdown(null)}
      >
        <View className="flex-1 justify-end bg-black/20">
          <Pressable className="absolute inset-0" onPress={() => setOpenedDropdown(null)} />

          <View
            className="rounded-t-2xl bg-white px-5 pt-4"
            style={{ paddingBottom: insets.bottom + 12 }}
          >
            <Text className="mb-2 text-base font-semibold text-gray-900">{dropdownTitle}</Text>
            {dropdownOptions.map((option) => {
              const isSelected = selectedDropdownValue === option.label;
              return (
                <Pressable
                  key={option.value}
                  onPress={() => handleSelectOption(option)}
                  className="flex-row items-center justify-between border-b border-gray-100 py-3"
                >
                  <Text
                    className={`text-base ${isSelected ? 'text-custom-green' : 'text-gray-700'}`}
                  >
                    {option.label}
                  </Text>
                  {isSelected ? (
                    <MaterialIcons name="check-circle" size={18} color="#00b140" />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      </Modal>
    </View>
  );
};

export default AddItem;
