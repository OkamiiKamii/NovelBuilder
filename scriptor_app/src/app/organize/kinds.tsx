import { useLocalSearchParams } from 'expo-router';

import { KindsScreen } from '../../ui/organize/KindsScreen';

/** Types & fields; `?kind=<key>` opens on that type's pop-up. */
export default function KindsRoute() {
  const { kind } = useLocalSearchParams<{ kind?: string }>();
  return <KindsScreen initial={kind ?? null} />;
}
