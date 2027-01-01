import { DeleteItem, getCappingPotsbyTransitAccount, getCurrentCustomerAccount, getCustomerAccountByIdFundingSources, getRequestVerificationToken, getTransitAccount, GetShoppingCart, GetTransitAccountProducts, CapingPotResult, getAutoloadsByTransitAccountId, getTransitHistory, getSaleBySaleTransactionId, PaymentMethod, PostAddCardValueToShoppingCart, PostShoppingCartCheckoutCustomer, SalesTransactionData } from "@/api/holocardapi";
import { HoloAuthContext } from "@/contexts/holoauthcontext";
import { BaseHolocardTransaction, BoardingTransaction, HoloAccountInfo, HolocardAutoloadInfo, HolocardInfo, ItemDetail, PaymentDetail, Transaction, TransactionDetails } from "@/types/holo"
import { useCallback, useContext, useEffect, useRef, useState } from "react";

export const useFetchAccount = (refreshVersion = 0) => {
    const [account, setAccount] = useState<HoloAccountInfo | undefined>(undefined);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);

    const holoAuth = useContext(HoloAuthContext);

    useEffect(() => {
        const getAccount = async () => {
            if (!holoAuth?.session || !holoAuth.holoAccessGranted) {
                setLoading(false);
                return;
            }

            try {
                const data = await getCurrentCustomerAccount();
                
                const parsedAccountInfo: HoloAccountInfo = {
                    FirstName: data.FirstName,
                    LastName: data.LastName,
                    PhoneNumber: data.PhoneNumber,
                    Email: data.Email
                };
                
                setAccount(parsedAccountInfo);
            } catch (error) {
                console.error("Failed to fetch account:", error);
                setError(true)
            } finally {
                setLoading(false);
            }
        };
        getAccount();
    }, [holoAuth?.session, holoAuth?.holoAccessGranted, refreshVersion]);
    return { account, loading, error };
};

export const useFetchCards = (refreshVersion = 0) => {
    const [cards, setCards] = useState<HolocardInfo[] | undefined>(undefined);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    
    const holoAuth = useContext(HoloAuthContext); 

    useEffect(() => {
        const getCards = async () => {
        if (!holoAuth?.session || !holoAuth.holoAccessGranted) {
            setLoading(false);
            return;
        }

        try {
            const transitAccountData = await getTransitAccount(holoAuth.session!);
            const parsedCards: HolocardInfo[] = transitAccountData.Result.map((res: any) => ({
            cardId: res.Id,
            cardPhyscialID: res.PrintedNumber,
            cardName: res.Description,
            cardType: res.CardTypeName,
            balance: res.Balance
            }));

            await Promise.all(parsedCards.map(async (card) => {
                const cappingPotsByTransitAccountData = await getCappingPotsbyTransitAccount(card.cardId, holoAuth.session!)
                card.holocardCappingInfo = cappingPotsByTransitAccountData.Result.map((res: CapingPotResult) => ({
                    Name: res.Name,
                    ValidFrom: res.ValidFrom,
                    ValidTo: res.ValidFrom,
                    Amount: res.Amount,
                    CurrentValue: res.CurrentValue,
                    MissingValue: res.MissingValue,
                    Description: res.Description
                }))
            }))

            cards?.forEach((card) => {
                card.holocardCappingInfo?.sort((a, b) => {
                    const timestampA:number = Date.parse(a.ValidTo);
                    const timestampB:number = Date.parse(b.ValidTo);
                    if(timestampA < timestampB){
                        return -1;
                    }
                    else if(timestampB === timestampA){
                        return 0;
                    }
                    return 1;
                })
            })

            await Promise.all(parsedCards.map(async (card) => {
            const CappingPotsByTransitAccountData = await GetTransitAccountProducts(card.cardId, holoAuth.session!)
            let latestPass:number = 0;
            card.holocardCappingInfo?.forEach((cappingInfo, index) => {
                const timestamp:number = Date.parse(cappingInfo.ValidTo) 
                if(cappingInfo.MissingValue === 0 && timestamp > latestPass){
                    latestPass = timestamp;
                    card.currentPass = cappingInfo.Name
                }
            })
            }));
            setCards([...parsedCards]); 
        } catch (error) {
            console.error("Failed to fetch cards: ", error);
            setError(true)
        } finally {
            setLoading(false);
        }
        };

        getCards();
    }, [holoAuth?.session, holoAuth?.holoAccessGranted, refreshVersion]);

    return { cards, loading, error };
};

export const useFetchAutoloads = (transitAccountId:number, refreshVersion = 0) => {
    const [autoloadsInfo, setAutoloadsInfo] = useState<HolocardAutoloadInfo[] | undefined>(undefined);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);

    const holoAuth = useContext(HoloAuthContext); 

    const getAutoloads = useEffect(() => {
        const getAutoloadsInfo = async () => {
            if (!holoAuth?.session || !holoAuth.holoAccessGranted) {
            setLoading(false);
            return;
        }

        try{
            const autoloadsInfo = await getAutoloadsByTransitAccountId(transitAccountId, holoAuth.session!)

            const parsedAutoloadsInfo:HolocardAutoloadInfo[] = autoloadsInfo.map((autoloadInfo) => {
                if(autoloadInfo.PeriodRunDate){
                    return{
                        cardId: transitAccountId,
                        autoloadId: autoloadInfo.Id,
                        autoloadType: "Monthly",
                        autoloadDate: autoloadInfo.PeriodRunDate,
                        autoloadAmount: autoloadInfo.AutoloadValue
                    }
                }else{
                    return{
                        cardId: transitAccountId,
                        autoloadId: autoloadInfo.Id,
                        autoloadType: "Threshold",
                        autoloadThresholdAmount: autoloadInfo.AutoloadThresholdValue,
                        autoloadAmount: autoloadInfo.AutoloadValue
                    }
                }
            })
            setAutoloadsInfo(...[parsedAutoloadsInfo])
        }catch(error){
            console.error("Failed to fetch schedule autoloads: ", error)
            setError(true)
        }finally{
            setLoading(false)
        }
        }
    getAutoloadsInfo();
    },[transitAccountId, holoAuth?.session, holoAuth?.holoAccessGranted, refreshVersion])
    return {autoloadsInfo, loading, error}
}

export const useFetchCardHistory = (transitAccountId:number, take?:number, refreshVersion = 0) => {

    const [cardHistory, setcardHistory] = useState<Transaction[] | undefined>(undefined);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);

    const holoAuth = useContext(HoloAuthContext);

    const getCardHistory = useEffect(()=>{

            const getCardHistoryData = async () => {
                if (!holoAuth?.session || !holoAuth.holoAccessGranted) {
                setLoading(false);
                return;
            }
            try{
                const cardHistory = await getTransitHistory(transitAccountId, take);
                const parsedcardHistory:Transaction[] = cardHistory.map((transaction, index) => {
                    const base = {
                        cardId: transitAccountId,
                        transactionId: transaction.Transaction.TransactionId,
                        trasactionName: transaction.Transaction.TicketName,
                        timestamp: transaction.Transaction.Timestamp,
                        result: transaction.Transaction.Result,
                        transactionType: transaction.Transaction.TransactionType
                    }

                    const finance = {
                            balance: transaction.Transaction.PurseBalance ?? 0,
                            credit: transaction.Transaction.PurseCredit ?? 0,
                    }

                    const travel = {
                        stopName: transaction.Transaction.StopName,
                        vehicleNumber: transaction.Transaction.VehicleNumber,
                        lineName: transaction.Transaction.LineName,
                        validFrom: transaction.Transaction.ValidFrom,
                        validTo: transaction.Transaction.ValidTo
                    }

                    return{...base, ...finance, ...travel} as Transaction
                })
                setcardHistory(...[parsedcardHistory])
            }catch(error){
                console.error("Failed to fetch card history: ", error)
                setError(true)
            }finally{
                setLoading(false)
            }
        }
        getCardHistoryData()
    }, [transitAccountId, take, holoAuth?.session, holoAuth?.holoAccessGranted, refreshVersion])
    
    return{cardHistory, loading, error}
}

export const useFetchTransactionInfo = (transactionId: string, refreshVersion = 0) => {
    const [transactionInfo, setTransactionInfo] = useState<TransactionDetails | undefined>(undefined);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);

    const holoAuth = useContext(HoloAuthContext);

    const getTransactionInfo = useEffect(() => {
        const getTransactionInfoData = async () => {
            if (!holoAuth?.session || !holoAuth.holoAccessGranted) {
                setLoading(false);
                return;
            }try{
                const transactionInfo = await getSaleBySaleTransactionId(transactionId);
                const itemDetails:ItemDetail[] = transactionInfo.SaleItems.map((saleItem, index) => (
                    {
                    ItemName: saleItem.TicketName,
                    ItemId: saleItem.FareMediaId,
                    CardBalanceAfter: saleItem.Balance,
                    Price: saleItem.Price,
                    CardId: saleItem.PrintedCardNumber
                    }
                )); 
                const paymentDetails:PaymentDetail[] = transactionInfo.Payments.map((payment, index) => ({
                    // PaymentName: string; add later, will need another the API call GetCustomerAccountByIdFundingSources to find the name
                    PaymentMethod: payment.PaymentMethod,
                    CreditCard: payment.CreditCardNetwork,
                    CreditCardNumber: payment.MaskedPan,
                    Amount: payment.Amount, // amount taken out or put in to the payment
                    ItemId: payment.FareMediaId ? payment.FareMediaId : null //assuming the mediafare id will link to what payment was used for what item
                }))
                const parsedTransactionInfo:TransactionDetails = {
                            RecieptReference: transactionInfo.ReceiptReference,
                            Timestamp: transactionInfo.SaleDate,
                            ItemDetails : itemDetails, 
                            PaymentDetails: paymentDetails,
                            // PurchaseLocation : PurchaseLocationType Will do later
                }
                setTransactionInfo(parsedTransactionInfo);
            }catch(error){
                console.error("Failed to fetch transaction info(", transactionId, "): ", error)
                setError(true);
            }finally{
                setLoading(false)
            }
        }
    getTransactionInfoData();
    }, [transactionId, holoAuth?.session, holoAuth?.holoAccessGranted, refreshVersion])
    return {transactionInfo, loading, error}
}
export const useLoadCard = (amount: number, cardId: number, paymentMethod: string) => {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<Error | undefined>(undefined);
    const [transaction, setTransaction] = useState<SalesTransactionData | undefined>(undefined);
    const isLoading = useRef(false);
    const holoAuth = useContext(HoloAuthContext);

    const loadCard = useCallback(async () => {
        if (isLoading.current) {
            throw new Error("A card load is already in progress");
        }

        isLoading.current = true;
        setLoading(true);
        setError(undefined);
        setTransaction(undefined);

        try {
            if (!holoAuth?.session || !holoAuth.holoAccessGranted) {
                throw new Error("Holo access is not available");
            }
            if (!Number.isInteger(amount) || amount <= 0) {
                throw new Error("Card load amount must be a positive number of cents");
            }
            if (!Number.isInteger(cardId) || cardId <= 0) {
                throw new Error("A valid transit card ID is required");
            }

            const fundingSourceId = Number(paymentMethod);
            if (!Number.isInteger(fundingSourceId) || fundingSourceId <= 0) {
                throw new Error("A valid payment method is required");
            }

            const [account, transitAccounts, cart, requestVerificationToken] = await Promise.all([
                getCurrentCustomerAccount(),
                getTransitAccount(),
                GetShoppingCart(),
                getRequestVerificationToken(
                    "https://www.holocard.net/en/customeraccount/my-cards/"
                )
            ]);

            if (!account.ShippingAddressId) {
                throw new Error("A shipping address is required to check out");
            }

            const transitAccount = transitAccounts.Result.find((item) => item.Id === cardId);
            if (!transitAccount) {
                throw new Error(`Transit card ${cardId} was not found`);
            }

            const fundingSources = await getCustomerAccountByIdFundingSources(account.Id);
            const fundingSource = fundingSources.Result.find((source) => source.Id === fundingSourceId);
            if (!fundingSource) {
                throw new Error("The selected payment method was not found");
            }

            const reusableCartItem = cart.Items.find((item) =>
                (item.FareMediaId === transitAccount.FareMediaId ||
                    item.PrintedCardNumber === transitAccount.PrintedNumber) &&
                item.Products.length === 1 &&
                item.Products[0].Price === amount
            );

            for (const item of cart.Items) {
                if (item.Id !== reusableCartItem?.Id) {
                    await DeleteItem(
                        item.Id,
                        item.Products ?? [],
                        requestVerificationToken,
                    );
                }
            }

            let currentCart = await GetShoppingCart();
            const reusableItemIsStillPresent = reusableCartItem !== undefined &&
                currentCart.Items.some((item) => item.Id === reusableCartItem.Id);

            if (reusableItemIsStillPresent) {
                if (currentCart.Items.length !== 1) {
                    throw new Error("The shopping cart changed while preparing the card load");
                }
            } else {
                if (currentCart.Items.length !== 0) {
                    throw new Error("Could not empty the shopping cart before adding card value");
                }
                await PostAddCardValueToShoppingCart(
                    cardId,
                    amount,
                    await getRequestVerificationToken("https://www.holocard.net/en/customeraccount/shopping-cart/")
                );
            }

            const checkoutCart = await GetShoppingCart();
            const cartItemsForLog = checkoutCart.Items.map((item) => ({
                id: item.Id,
                quantity: item.Quantity,
                price: item.Price,
                productId: item.ProductId,
                fareProduct: item.FareProduct,
                cardNumber: item.PrintedCardNumber
                    ? `...${item.PrintedCardNumber.slice(-4)}`
                    : null,
                products: item.Products.map((product) => ({
                    id: product.Id,
                    productId: product.ProductId,
                    quantity: product.Quantity,
                    price: product.Price
                }))
            }));
            const cartValue = checkoutCart.Items.reduce(
                (sum, item) =>
                    sum + (item.Price ?? 0) * item.Quantity + item.Products.reduce((s, p) => s + (p.Price ?? 0) * p.Quantity * item.Quantity, 0), 0);

            if (cartValue !== amount) {
                throw new Error(`Cart total (${cartValue}) doesn't match the requested ${amount}. Nothing was charged.`);
            }
            const crtCookie = holoAuth.session.split(";").find((cookie) =>
                cookie.trim().startsWith("__crt=")
            );
            const crtCookieLog = crtCookie ? "[redacted; present]" : "[not found]";

            console.log("GetShoppingCart before checkout:", {
                items: checkoutCart.Items,
                value: cartValue,
                __crt: crtCookieLog
            });

            const paymentMethods: PaymentMethod[] = [{
                Description: `${fundingSource.Name} (${fundingSource.MaskedPan})`,
                Id: fundingSource.Id,
                IsDefault: fundingSource.isDefault,
                Balance: 0,
                Type: "FundingSource",
                PaymentAmount: amount
            }];
            console.log("PostShoppingCartCheckoutCustomer payload:", {
                shippingAddressId: account.ShippingAddressId,
                amount,
                paymentMethods: paymentMethods,
                __crt: crtCookieLog
            });
            const checkout = await PostShoppingCartCheckoutCustomer(
                account.ShippingAddressId,
                paymentMethods,
                await getRequestVerificationToken("https://www.holocard.net/en/customeraccount/shopping-cart/")
            );
            setTransaction(checkout);
            return checkout;
        } catch (caughtError) {
            const loadError = caughtError instanceof Error
                ? caughtError
                : new Error(String(caughtError));
            console.error("Failed to load card:", loadError);
            setError(loadError);
            throw loadError;
        } finally {
            isLoading.current = false;
            setLoading(false);
        }
    }, [amount, cardId, holoAuth, paymentMethod]);

    return { loadCard, loading, error, transaction };
}