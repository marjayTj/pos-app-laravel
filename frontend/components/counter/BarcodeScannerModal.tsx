import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import {
  BarcodeScanningResult,
  type BarcodeType,
  CameraView,
  useCameraPermissions,
} from 'expo-camera';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

type Props = {
  visible: boolean;
  height: number;
  onClose: () => void;
  onScanned: (barcode: string) => void;
};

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

const BarcodeScannerModal = ({ visible, height, onClose, onScanned }: Props) => {
  const [permission, requestPermission] = useCameraPermissions();
  const [hasScanned, setHasScanned] = useState(false);

  useEffect(() => {
    if (!visible) {
      setHasScanned(false);
    }
  }, [visible]);

  useEffect(() => {
    if (!hasScanned) return;
    const timer = setTimeout(() => setHasScanned(false), 900);
    return () => clearTimeout(timer);
  }, [hasScanned]);

  const canUseCamera = permission?.granted === true;

  const permissionLabel = useMemo(() => {
    if (permission == null) return 'Checking camera permission...';
    if (permission.granted) return '';
    if (permission.canAskAgain) return 'Allow camera access to scan item barcodes.';
    return 'Camera permission is blocked. Enable it in app settings to use barcode scanning.';
  }, [permission]);

  const handleBarcodeScanned = useCallback(
    ({ data }: BarcodeScanningResult) => {
      if (hasScanned) return;
      const normalized = data.trim();
      if (!normalized) return;
      setHasScanned(true);
      onScanned(normalized);
    },
    [hasScanned, onScanned],
  );

  if (!visible) return null;

  return (
    <View
      className="mt-3 overflow-hidden rounded-2xl border border-gray-200 bg-black"
      style={{ height }}
    >
      {canUseCamera ? (
        <View className="flex-1">
          <CameraView
            style={{ flex: 1 }}
            facing="back"
            onBarcodeScanned={hasScanned ? undefined : handleBarcodeScanned}
            barcodeScannerSettings={{ barcodeTypes: BARCODE_TYPES }}
          />
          <View className="pointer-events-none absolute inset-0 items-center justify-center">
            <View className="h-28 w-56 rounded-xl border-2 border-white/85" />
          </View>
          <View className="absolute left-0 right-0 top-0 flex-row items-center justify-between px-3 pb-2 pt-3">
            <Text className="font-poppins-medium text-xs text-white">Scanning Barcode...</Text>
            <Pressable onPress={onClose} className="rounded-full bg-black/45 px-3 py-1.5">
              <Text className="text-[10px] font-semibold text-white">CLOSE SCANNER</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View className="flex-1 items-center justify-center px-6">
          <MaterialIcons name="photo-camera" size={26} color="#e5e7eb" />
          <Text className="mt-2 text-center text-xs text-white">{permissionLabel}</Text>
          {permission?.canAskAgain !== false ? (
            <Pressable
              onPress={() => requestPermission()}
              className="mt-3 rounded-full bg-custom-green px-4 py-2"
            >
              <Text className="font-poppins-medium text-[10px] text-white">ALLOW CAMERA</Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={onClose}
            className="mt-2 rounded-full border border-gray-300 px-4 py-2"
          >
            <Text className="font-poppins-medium text-[10px] text-white">CLOSE SCANNER</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
};

export default BarcodeScannerModal;
