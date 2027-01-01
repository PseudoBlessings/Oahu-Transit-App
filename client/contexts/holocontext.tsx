import { createContext, PropsWithChildren, useCallback, useState} from "react"
import { useFetchAccount, useFetchCards} from "@/hooks/holo/holohooks"
import { HoloAccountInfo, HolocardInfo } from "@/types/holo"

interface HoloContextValue{
    holocards: HolocardInfo[] | undefined;
    holoAccount: HoloAccountInfo | undefined;
    holocardsLoading: boolean;
    holoAccountLoading: boolean;
    holocardsError: boolean;
    holoAccountError: boolean;
    refreshVersion: number;
    refresh: () => void;
}

export const HoloContext = createContext<HoloContextValue | undefined>(undefined);

export default function HoloProvider({ children }: PropsWithChildren){
    const [refreshVersion, setRefreshVersion] = useState(0);
    const refresh = useCallback(() => setRefreshVersion((version) => version + 1), []);
    const {cards, loading:cardsLoading, error:errorLoadingCards} = useFetchCards(refreshVersion)
    const {account, loading:accountLoading, error:errorLoadingAccount} = useFetchAccount(refreshVersion)
    return(
        <HoloContext value={{
            holocards: cards, 
            holoAccount: account, 
            holocardsLoading: cardsLoading,
            holoAccountLoading: accountLoading,
            holocardsError: errorLoadingCards,
            holoAccountError: errorLoadingAccount,
            refreshVersion,
            refresh
            }}>
            {children}
        </HoloContext>
        
    )
}
