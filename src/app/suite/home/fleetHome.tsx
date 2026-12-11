// Fleet home, concept A ("the yard"): see src/app/FleetDispatchScreens.tsx.
import type { Role, Screen, Toast } from "../../constants";
import { FleetYard } from "../../FleetDispatchScreens";

export default function FleetHome(p: { nav: (screen: Screen, label: string, param?: string) => void; add: (t: Omit<Toast, "id">) => void; staffName: string; role: Role }) {
  return <FleetYard {...p} />;
}
