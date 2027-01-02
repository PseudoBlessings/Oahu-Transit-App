import { Pressable, ScrollView, View, Text } from "react-native";
import { useCallback, useContext} from 'react'
import { HolocardBalance, HolocardInfo, HolocardActivityPreview} from "@/components/holocardcomponets";
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import {HoloContext} from '@/contexts/holocontext'
import { useFetchAutoloads, useFetchCardHistory } from "@/hooks/holo/holohooks";
import { HolocardAutoloadInfo } from "@/types/holo";
import { Colors, textStyles } from "@/components/style";



export default function Holocard(){

    const router = useRouter();
    const handleSeeAllActivities = (cardId: number) => {
        router.push({
        pathname: "/card/history/[id]",
        params: { id: cardId }
        });
    };

    const { id } = useLocalSearchParams();
    const holoContext = useContext(HoloContext);
    const refresh = holoContext?.refresh;
    useFocusEffect(useCallback(() => {
        refresh?.();
    }, [refresh]));

const holocard = holoContext?.holocards?.find((card) => {
    if (!id) 
        return false;
    return String(card.cardId) === String(id);
    })

    const today = new Date()

    const refreshVersion = holoContext?.refreshVersion ?? 0;
    const {autoloadsInfo, loading:autoloadInfoLoading, error:errorLoadingAutoloadInfo} = useFetchAutoloads(holocard?.cardId ?? 0, refreshVersion)
    const {cardHistory, loading:cardHistoryLoading, error:errorLoadingCardHistory} = useFetchCardHistory(holocard?.cardId ?? 0, undefined, refreshVersion)
    
    return(
        <>
        <Stack.Screen options={{ title: holocard?.cardName ?? "Holocard" }} />
        <ScrollView contentContainerStyle={{paddingHorizontal:5, paddingTop:10, paddingBottom:60, gap:15}} style={{backgroundColor:`${Colors.HoloSecondaryColor}`}}>
            <HolocardInfo cardName={holocard?.cardName ?? "Holocard"} cardType={holocard?.cardType ?? ""} physicalCardId={holocard?.cardPhyscialID ?? ""}/>
            <HolocardBalance cardId={holocard?.cardId ?? 0} currentBalance={holocard?.balance ?? 0} currentCaps={holocard?.holocardCappingInfo} autoloadsInfo={autoloadsInfo}/>
            {/* Card Activites Preview */}
            <View className="flex flex-col">
                <View className="flex-row justify-between">
                    <Text className="text-white" style={[textStyles.h1, textStyles.bold]}>Card Activity</Text>
                    <Pressable key={holocard?.cardId ?? 0} onPress={() => handleSeeAllActivities(holocard?.cardId ?? 0)}>
                        <Text className="text-white" style={[textStyles.h1]}>See All</Text>
                    </Pressable>
                </View>
                {cardHistory?.slice(0, 3).map((activity) => (
                    <HolocardActivityPreview
                        key={activity.transactionId}
                        holocardActivity={activity}
                    />
                ))}
            </View>
        </ScrollView>
        </>
    )
} 