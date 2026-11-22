import { useLocalSearchParams } from 'expo-router';

import { SystemScreen } from '../../ui/systems/SystemScreen';

/** A system's page (systemsPath): `?system=<id>` the system shown, `&tab=<tab>` a blueprint tab, `&sheet=<id>` a sheet,
 * `&item=<id>` an item (a skill…) opened. */
export default function SystemsRoute() {
  const { system, tab, sheet, item } = useLocalSearchParams<{ system?: string; tab?: string; sheet?: string; item?: string }>();
  return <SystemScreen systemId={system ?? null} tab={tab ?? null} sheetId={sheet ?? null} itemId={item ?? null} />;
}
