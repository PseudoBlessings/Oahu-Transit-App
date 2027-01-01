import { useContext, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Modal,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    View
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
    getCurrentCustomerAccount,
    getCustomerAccountByIdFundingSources,
    GetCustomerAccountByIdFundingSourcesResult
} from "@/api/holocardapi";
import { HoloAuthContext } from "@/contexts/holoauthstate";
import { HoloContext } from "@/contexts/holocontext";
import { useLoadCard } from "@/hooks/holo/holohooks";
import { Colors, textStyles } from "@/components/style";

interface LoadCardModalProps {
    cardId: number;
    visible: boolean;
    onClose: () => void;
}

const loadAmounts = [500, 1000, 2500, 5000];
const minimumLoadAmount = 50;
const warningLoadAmount = 3000;

function parseAmountToCents(value: string): number | undefined {
    if (!/^\d*\.?\d{0,2}$/.test(value) || !/\d/.test(value)) return undefined;

    const [dollars = "0", cents = ""] = value.split(".");
    const amount = Number(dollars || "0") * 100 + Number(`${cents}00`.slice(0, 2));
    return Number.isSafeInteger(amount) ? amount : undefined;
}

export default function LoadCardModal({ cardId, visible, onClose }: LoadCardModalProps) {
    const holoAuth = useContext(HoloAuthContext);
    const holoContext = useContext(HoloContext);
    const session = holoAuth?.session;
    const accessGranted = holoAuth?.holoAccessGranted;
    const [amountInput, setAmountInput] = useState("");
    const [fundingSources, setFundingSources] = useState<GetCustomerAccountByIdFundingSourcesResult[]>([]);
    const [selectedPaymentMethod, setSelectedPaymentMethod] = useState("");
    const [showPaymentMethods, setShowPaymentMethods] = useState(false);
    const [fundingSourcesLoading, setFundingSourcesLoading] = useState(false);
    const [fundingSourcesError, setFundingSourcesError] = useState<string | undefined>();
    const [submitted, setSubmitted] = useState(false);
    const amount = parseAmountToCents(amountInput) ?? 0;
    const amountIsValid = amount > minimumLoadAmount;
    const { loadCard, loading: checkoutLoading, error: checkoutError } =
        useLoadCard(amount, cardId, selectedPaymentMethod);

    useEffect(() => {
        if (!visible || !session || !accessGranted) return;

        let cancelled = false;
        const getFundingSources = async () => {
            setFundingSourcesLoading(true);
            try {
                const account = await getCurrentCustomerAccount(session);
                const data = await getCustomerAccountByIdFundingSources(account.Id, session);
                if (cancelled) return;

                const availableSources = data.Result.filter((source) => !source.IsBlocked);
                setFundingSources(availableSources);
                setSelectedPaymentMethod(
                    String(availableSources.find((source) => source.isDefault)?.Id ?? availableSources[0]?.Id ?? "")
                );
            } catch (error) {
                console.error("Failed to load payment methods:", error);
                if (!cancelled) {
                    setFundingSourcesError(
                        error instanceof Error ? error.message : "Could not load payment methods."
                    );
                }
            } finally {
                if (!cancelled) setFundingSourcesLoading(false);
            }
        };

        getFundingSources();
        return () => {
            cancelled = true;
        };
    }, [accessGranted, session, visible]);

    const selectedSource = fundingSources.find(
        (source) => String(source.Id) === selectedPaymentMethod
    );

    const closeModal = () => {
        if (checkoutLoading) return;
        setAmountInput("");
        setFundingSources([]);
        setSelectedPaymentMethod("");
        setShowPaymentMethods(false);
        setFundingSourcesLoading(false);
        setFundingSourcesError(undefined);
        setSubmitted(false);
        onClose();
    };

    const confirmLoad = async () => {
        setSubmitted(true);
        try {
            await loadCard();
            closeModal();
            holoContext?.refresh();
        } catch (error) {
            console.error("Card load checkout failed:", error);
        }
    };

    return (
        <Modal
            animationType="fade"
            onRequestClose={() => {
                closeModal();
            }}
            transparent
            visible={visible}
        >
            <View style={styles.backdrop}>
                <Pressable
                    accessibilityLabel="Close load card modal"
                    disabled={checkoutLoading}
                    onPress={closeModal}
                    style={StyleSheet.absoluteFill}
                />
                <View style={styles.panel}>
                    <Text style={[textStyles.h2, styles.title]}>Loading Card</Text>

                    <View style={styles.paymentMethodContainer}>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Choose payment method"
                            disabled={
                                !session ||
                                !accessGranted ||
                                fundingSourcesLoading ||
                                fundingSources.length === 0
                            }
                            onPress={() => setShowPaymentMethods((shown) => !shown)}
                            style={styles.paymentMethodButton}
                        >
                            <Text numberOfLines={1} style={[textStyles.h2, styles.paymentMethodText]}>
                                {selectedSource
                                    ? `${selectedSource.isDefault ? "Default • " : ""}${selectedSource.Name} (${selectedSource.MaskedPan})`
                                    : "Select Payment Method"}
                            </Text>
                            <Ionicons
                                name={showPaymentMethods ? "chevron-up" : "chevron-down"}
                                size={24}
                                color="#000"
                            />
                        </Pressable>
                        {showPaymentMethods && (
                            <View style={styles.paymentMethodList}>
                                {fundingSources.map((source) => (
                                    <Pressable
                                        key={source.Id}
                                        onPress={() => {
                                            setSelectedPaymentMethod(String(source.Id));
                                            setShowPaymentMethods(false);
                                        }}
                                        style={styles.paymentMethodOption}
                                    >
                                        <Text style={[textStyles.h3, styles.paymentMethodOptionText]}>
                                            {source.isDefault ? "Default • " : ""}
                                            {source.Name} ({source.MaskedPan})
                                        </Text>
                                    </Pressable>
                                ))}
                            </View>
                        )}
                    </View>

                    <Text accessibilityLiveRegion="polite" style={styles.amount}>
                        ${(amount / 100).toFixed(2)}
                    </Text>

                    <View style={styles.customAmountContainer}>
                        <Text style={[textStyles.h3, styles.customAmountLabel]}>Custom amount (USD)</Text>
                        <TextInput
                            accessibilityLabel="Custom load amount in dollars"
                            editable={!checkoutLoading}
                            keyboardType="decimal-pad"
                            onChangeText={(value) => {
                                const sanitized = value.replace(/[^\d.]/g, "");
                                const [dollars = "", ...fractionParts] = sanitized.split(".");
                                const fraction = fractionParts.join("").slice(0, 2);
                                setAmountInput(
                                    fractionParts.length > 0 ? `${dollars}.${fraction}` : dollars
                                );
                            }}
                            placeholder="0.00"
                            returnKeyType="done"
                            value={amountInput}
                            style={styles.customAmountInput}
                        />
                        <Text style={styles.minimumAmountText}>Load must be above $0.50.</Text>
                    </View>

                    <View style={styles.amountOptions}>
                        {loadAmounts.map((value) => (
                            <Pressable
                                accessibilityRole="button"
                                accessibilityState={{ selected: amount === value }}
                                disabled={checkoutLoading}
                                key={value}
                                onPress={() => setAmountInput((value / 100).toFixed(2))}
                                style={[
                                    styles.amountButton,
                                    amount === value && styles.amountButtonSelected
                                ]}
                            >
                                <Text style={[textStyles.h2, styles.amountButtonText]}>
                                    ${(value / 100).toFixed(2)}
                                </Text>
                            </Pressable>
                        ))}
                    </View>

                    {amount > 0 && amount <= minimumLoadAmount && (
                        <Text accessibilityRole="alert" style={styles.errorText}>
                            Enter an amount above $0.50 to continue.
                        </Text>
                    )}
                    {amount > warningLoadAmount && (
                        <Text accessibilityLiveRegion="polite" style={styles.warningText}>
                            Warning: This load is over $30.00.
                        </Text>
                    )}
                    {(fundingSourcesLoading || checkoutLoading) && (
                        <ActivityIndicator color={Colors.HoloAccentColor} size="large" />
                    )}
                    {(!session || !accessGranted) && (
                        <Text accessibilityRole="alert" style={styles.errorText}>
                            Sign in to choose a payment method.
                        </Text>
                    )}
                    {fundingSourcesError && (
                        <Text accessibilityRole="alert" style={styles.errorText}>
                            {fundingSourcesError}
                        </Text>
                    )}
                    {submitted && checkoutError && (
                        <Text accessibilityRole="alert" style={styles.errorText}>
                            {checkoutError.message}
                        </Text>
                    )}
                    {!fundingSourcesLoading && !fundingSourcesError && fundingSources.length === 0 && (
                        <Text style={styles.errorText}>No available payment methods.</Text>
                    )}

                    <View style={styles.actions}>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Confirm card load"
                            disabled={
                                !amountIsValid ||
                                cardId <= 0 ||
                                !selectedPaymentMethod ||
                                !session ||
                                !accessGranted ||
                                fundingSourcesLoading ||
                                checkoutLoading
                            }
                            onPress={confirmLoad}
                            style={[
                                styles.actionButton,
                                styles.confirmButton,
                                (!amountIsValid || cardId <= 0 || !selectedPaymentMethod || checkoutLoading) &&
                                    styles.disabledButton
                            ]}
                        >
                            <Ionicons name="checkmark" size={54} color="#00B6E3" />
                        </Pressable>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Cancel card load"
                            disabled={checkoutLoading}
                            onPress={closeModal}
                            style={[styles.actionButton, styles.cancelButton]}
                        >
                            <Ionicons name="close" size={54} color="#A00000" />
                        </Pressable>
                    </View>
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    backdrop: {
        flex: 1,
        backgroundColor: "rgba(0, 0, 0, 0.72)",
        alignItems: "center",
        justifyContent: "center",
        padding: 20
    },
    panel: {
        width: "100%",
        maxWidth: 680,
        height: "88%",
        maxHeight: 820,
        backgroundColor: "#fff",
        borderRadius: 18,
        paddingHorizontal: 24,
        paddingVertical: 28,
        alignItems: "center",
        justifyContent: "space-between"
    },
    title: {
        color: "#000",
        textAlign: "center",
        marginTop: 28
    },
    paymentMethodContainer: {
        width: "100%",
        zIndex: 2,
        alignItems: "center"
    },
    paymentMethodButton: {
        width: "100%",
        minHeight: 54,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8
    },
    paymentMethodText: {
        color: "#000",
        flexShrink: 1,
        textAlign: "center"
    },
    paymentMethodList: {
        position: "absolute",
        top: 56,
        width: "95%",
        maxHeight: 180,
        backgroundColor: "#fff",
        borderRadius: 10,
        borderColor: "#ccc",
        borderWidth: 1,
        elevation: 5,
        zIndex: 3
    },
    paymentMethodOption: {
        minHeight: 48,
        paddingHorizontal: 12,
        justifyContent: "center",
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: "#ccc"
    },
    paymentMethodOptionText: {
        color: "#000"
    },
    amount: {
        color: "#000",
        fontFamily: "Nimbus Sans L",
        fontSize: 66,
        fontWeight: "bold"
    },
    customAmountContainer: {
        width: "100%",
        alignItems: "center",
        gap: 4
    },
    customAmountLabel: {
        color: "#000"
    },
    customAmountInput: {
        width: "65%",
        minHeight: 48,
        borderColor: "#888",
        borderWidth: 1,
        borderRadius: 8,
        color: "#000",
        fontSize: 24,
        textAlign: "center",
        paddingHorizontal: 12,
        paddingVertical: 6
    },
    minimumAmountText: {
        color: "#555",
        fontSize: 14
    },
    warningText: {
        color: "#8A4B00",
        textAlign: "center",
        fontSize: 15,
        fontWeight: "bold"
    },
    amountOptions: {
        width: "100%",
        flexDirection: "row",
        justifyContent: "center",
        gap: 10
    },
    amountButton: {
        flex: 1,
        minHeight: 64,
        paddingHorizontal: 4,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: Colors.HoloAccentColor,
        borderRadius: 16
    },
    amountButtonSelected: {
        backgroundColor: "#28613B"
    },
    amountButtonText: {
        color: "#fff",
        fontSize: 18,
        fontWeight: "bold"
    },
    errorText: {
        color: "#A00000",
        textAlign: "center",
        fontSize: 15
    },
    actions: {
        width: "75%",
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 52
    },
    actionButton: {
        width: 72,
        height: 72,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 3,
        borderRadius: 16,
        backgroundColor: "#fff"
    },
    confirmButton: {
        borderColor: "#00B6E3"
    },
    cancelButton: {
        borderColor: "#A00000"
    },
    disabledButton: {
        opacity: 0.45
    }
});
