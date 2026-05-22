import React from 'react';
import ReportEmptyState from './ReportEmptyState';
import SummaryRow from './SummaryRow';
import { FlatList, View } from 'react-native';

export type ReportItem = {
  id: string;
  title: string;
  value: string;
  onPress?: () => void;
};

type Props = {
  items: ReportItem[];
};

const ReportSummaryList = ({ items }: Props) => {
  if (!items.length) {
    return <ReportEmptyState />;
  }

  return (
    <FlatList
      data={items}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => (
        <SummaryRow title={item.title} value={item.value} onPress={item.onPress} />
      )}
      contentContainerClassName="bg-white pb-4"
    />
  );
};

export default ReportSummaryList;
