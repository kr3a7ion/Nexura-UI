import { createContext, useContext } from "react";
/** Can the signed-in person open this screen? (Department Team can close screens for a person.) Homes hide links to closed screens. */
export const OpensContext = createContext<(screen: string) => boolean>(() => true);
export const useOpens = () => useContext(OpensContext);

/** Open another screen from deep inside a page (no-access card, handshake chips) without threading `nav` through props. */
export type NavFn = (screen: string, label: string, param?: string) => void;
export const NavContext = createContext<NavFn | null>(null);
export const useNav = () => useContext(NavContext);
