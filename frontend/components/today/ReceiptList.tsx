import { View, Text, FlatList } from 'react-native';
import ReceiptListItem from './ReceiptListItem';

export type ReceiptItem = {
  id: string;
  code: string;
  customer: string;
  time: string;
  amount: string;
};
type Props = {
  data: ReceiptItem[];
  onSelect?: (item: ReceiptItem) => void;
};

const ReceiptList = ({ data, onSelect }: Props) => {
  return (
    <FlatList
      data={data}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => (
        <ReceiptListItem
          code={item.code}
          customer={item.customer}
          time={item.time}
          amount={item.amount}
          onPress={onSelect ? () => onSelect(item) : undefined}
        />
      )}
      contentContainerClassName="pb-24"
    />
  );
};

export default ReceiptList;
