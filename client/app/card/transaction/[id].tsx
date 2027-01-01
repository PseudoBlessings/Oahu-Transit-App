import { HoloContext } from "@/contexts/holocontext";
import { useCallback, useContext } from "react";
import { Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import { View, Text } from "react-native";
import {textStyles, Colors} from "@/components/style"
import { useFetchTransactionInfo } from "@/hooks/holo/holohooks"
import { HolocardTransactionDetails } from "@/components/holocardcomponets"
import { Transaction } from "@/types/holo";


export default function TransactionDetails(){
    const { id} = useLocalSearchParams<{ id: string }>();
    const {cardActivityDetailsString} = useLocalSearchParams<{cardActivityDetailsString:string}>()
    const transactionId = Array.isArray(id) ? id[0] : id;
    const cardActivityDetails = JSON.parse(cardActivityDetailsString) as Transaction
    const holoContext = useContext(HoloContext);
    const cardName = holoContext?.holocards?.find(
        (card) => card.cardId === cardActivityDetails.cardId
    )?.cardName ?? "Holocard";
    const refresh = holoContext?.refresh;
    useFocusEffect(useCallback(() => {
        refresh?.();
    }, [refresh]));

    const {transactionInfo, loading, error} = useFetchTransactionInfo(
        transactionId,
        holoContext?.refreshVersion ?? 0
    )


    return(
        <>
        <Stack.Screen options={{ title: `${cardName} Transaction` }} />
        <View className="flex-1 flex-col gap-3 p-10" style={{backgroundColor: Colors.HoloSecondaryColor}}>
            {
                loading ? <Text style={[textStyles.h1, textStyles.bold]}>Loading</Text>:(((transactionInfo && !error) || cardActivityDetails) ? <HolocardTransactionDetails holocardTransactionDetails={transactionInfo} holocardActivityTransaction={cardActivityDetails}/>:
                <Text style={[textStyles.h1, textStyles.bold]}>ERROR</Text>)
            }
        </View>
        </>
    )
}