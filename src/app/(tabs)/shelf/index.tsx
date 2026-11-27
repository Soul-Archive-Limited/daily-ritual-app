import { ShelfView } from '@/components/shelf/ShelfView';
import { TabHeader } from '@/components/TabHeader';
import { tr } from '@/i18n';

/** Every product with how full it is, as a restock list or a toiletry bag. */
export default function Shelf() {
  return <ShelfView header={(buttons) => <TabHeader title={tr('Shelf')}>{buttons}</TabHeader>} />;
}
