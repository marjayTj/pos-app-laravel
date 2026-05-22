import Header from '@/components/ui/Header';

type Props = { title: string; onBack?: () => void };

const HeaderName = ({ title, onBack }: Props) => <Header title={title} onBack={onBack} />;

export default HeaderName;
