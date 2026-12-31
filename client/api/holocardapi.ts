export interface APIResponse<APIResponseDataType>{
    Data?: APIResponseDataType;
    data?: APIResponseDataType;
    ErrorsByField?: Record<string, unknown>;
    errorsByField?: Record<string, unknown>;
    Messages?: string[];
    messages?: string[];
    Success?: boolean;
    success?: boolean;
    response?: unknown;
}

function appendFormValue(
    searchParams: URLSearchParams,
    key: string,
    value: unknown
): void {
    if (value === undefined) return;

    if (value === null) {
        searchParams.append(key, "");
        return;
    }

    if (Array.isArray(value)) {
        value.forEach((item, index) => {
            appendFormValue(searchParams, `${key}[${index}]`, item);
        });
        return;
    }

    if (typeof value === "object") {
        for (const [nestedKey, nestedValue] of Object.entries(value)) {
            appendFormValue(searchParams, `${key}[${nestedKey}]`, nestedValue);
        }
        return;
    }

    searchParams.append(key, String(value));
}

async function apiRequest<APIResponseDataType>(endpoint: string, httpMethod:"GET"|"POST", cookies?: string, params?:Record<string, unknown>, contentType?:string, requestVerficationToken?:string):Promise<APIResponseDataType>{
    let body:string | null = null;
    if (params) {
        const searchParams = new URLSearchParams();

        for (const [key, value] of Object.entries(params)) {
            appendFormValue(searchParams, key, value);
        }

        if (requestVerficationToken) {
            searchParams.set("__RequestVerificationToken", requestVerficationToken);
        }

        body = searchParams.toString();
    }

    let response:Response;
    try{
        response = await fetch(`https://www.holocard.net/umbraco/${endpoint}`, {
            "headers": {
                ...(httpMethod === "POST" ? {"accept": "application/json, text/javascript, */*; q=0.01"}  : {"accept": "*/*"}),
                "accept-language": "en",
                "sec-ch-ua": "\"Not:A-Brand\";v=\"99\", \"Google Chrome\";v=\"145\", \"Chromium\";v=\"145\"",
                "sec-ch-ua-mobile": "?0",
                "sec-ch-ua-platform": "\"Windows\"",
                "sec-fetch-dest": "empty",
                "sec-fetch-mode": "cors",
                "sec-fetch-site": "same-origin",
                "x-requested-with": "XMLHttpRequest",
                ...(contentType ? {"content-type": `${contentType}`} : {}),
                ...(cookies ? { "cookie": cookies } : {}),
                "referrer": "https://www.holocard.net/en/customeraccount/my-cards/"
            },
            body,
            "method": `${httpMethod}`,
            ...(cookies ? {} : {"mode": "cors"}),
            ...(cookies ? {} : {"credentials": "include"})
            });

        if(!response.ok){
            throw new Error("HTTP Error: " + response.status + " Endpoint: " + endpoint)
        }

        const data:APIResponse<APIResponseDataType> = await response.json()
        const success = data.Success ?? data.success
        const messages = data.Messages ?? data.messages

        console.log("Success Message for Endpoint (", endpoint, "):", success)
        console.log("Message for Endpoint (", endpoint, "):", messages)

        if (messages?.[1] === "Invalid session"){
            throw new Error("Session/Cookies are invalid, please get new ones");
        }

        if (success !== true){
            const serverMessage = messages?.find((message) => message.trim().length > 0);
            throw new Error(serverMessage ?? "Request resulted in a false success")
        }

        const responseData = data.Data ?? data.data
        if (responseData === undefined) {
            throw new Error(`Response from ${endpoint} did not include data`)
        }
        return responseData
    }catch(error){
        console.error("Endpoint: " + endpoint + " failed to " + httpMethod + " | Error Message: " + error )
        throw error
    }
}

export async function getRequestVerificationToken(url: string, cookies?: string): Promise<string> {
    const response = await fetch(url, {
        method: "GET",
        credentials: cookies ? "omit" : "include",
        headers: { accept: "text/html", "accept-language": "en", ...(cookies ? { cookie: cookies } : {}) },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status} fetching ${url}`);

    const token = /name=["']__RequestVerificationToken["'][^>]*?value=["']([^"']+)["']/i.exec(await response.text())?.[1];
    if (!token) throw new Error(`No __RequestVerificationToken found at ${url}`);
    return token;
}


export async function ping(cookies?: string):Promise<number>{
    let response;
    try{
        if(cookies && cookies.trim().length > 0){
            response = await fetch("https://www.holocard.net/umbraco/Api/SessionApi/Ping", {
                "headers": {
                    "accept": "*/*",
                    "accept-language": "en-US,en;q=0.9",
                    "sec-ch-ua": "\"Not:A-Brand\";v=\"99\", \"Google Chrome\";v=\"145\", \"Chromium\";v=\"145\"",
                    "sec-ch-ua-mobile": "?0",
                    "sec-ch-ua-platform": "\"Windows\"",
                    "sec-fetch-dest": "empty",
                    "sec-fetch-mode": "cors",
                    "sec-fetch-site": "same-origin",
                    "x-requested-with": "XMLHttpRequest",
                    "cookie": cookies,
                    "Referer": "https://www.holocard.net/en/customeraccount/my-cards/"
                },
                "body": null,
                "method": "GET"
                });
        }else{
            response = await fetch("https://www.holocard.net/umbraco/Api/SessionApi/Ping", {
            "headers": {
                "accept": "*/*",
                "accept-language": "en-US,en;q=0.9",
                "sec-ch-ua": "\"Not:A-Brand\";v=\"99\", \"Google Chrome\";v=\"145\", \"Chromium\";v=\"145\"",
                "sec-ch-ua-mobile": "?0",
                "sec-ch-ua-platform": "\"Windows\"",
                "sec-fetch-dest": "empty",
                "sec-fetch-mode": "cors",
                "sec-fetch-site": "same-origin",
                "x-requested-with": "XMLHttpRequest"
            },
            "referrer": "https://www.holocard.net/en/customeraccount/my-cards/",
            "body": null,
            "method": "GET",
            "mode": "cors",
            "credentials": "include"
            });
        }
        if (!response.ok) {
            throw new Error(`HTTP error status: ${response.status}`);
        }

        const pingTime = await response.json();
        if(pingTime === 0){
            throw new Error(`Ping time is too short: ${pingTime} ms`);
        }

        return pingTime
    }catch(error){
        console.error("Error pinning server info:", error);
        throw error; 
    }
}
interface CurrentCustomerAccountData {
    Id: number;
    UserName: string;
    FirstName: string;
    LastName: string;
    PhoneNumber: string;
    PhonePin: string;
    DateOfBirth: string; //ISO format
    Email: string;
    CellPhoneNumber: string;
    FaxNumber: string;
    Gender: number;
    ShippingAddressId: number;
    InvoiceAddressId: number;
    State: number;
    LastPasswordChange: string;
    IsPasswordTemporary: boolean;
    IsEmailConfirmed: boolean;
    CustomerLanguageId: any | null; 
    CustomerAccountRoleId: any | null;
    IsVerificationLockout: boolean;
    LockoutUntil: string;
    VanpoolGroupId: string;
    VanpoolOperatorId: any | null;
}

export async function getCurrentCustomerAccount(cookies?: string) {
        return apiRequest<CurrentCustomerAccountData>("api/CustomerAccountApi/GetCurrentCustomerAccount", "POST", cookies)
}

interface GetTransitAccountsResult {
    Id: number; // This is the card's online ID number
    Description: string; // This is the card's name
    FareCategory: number;
    FareCategoryExpiry: null;
    FareMediaId: string;
    PrintedNumber: string; // This is the card's physical ID number
    CardTypeName: string;
    FareMediaType: number;
    State: number;
    BlockingReason: number;
    IsIssued: boolean;
    Balance: number; // This is the card's balance
    PreTaxBalance: number;
    CardholderId: null;
    CustomerAccountId: number;
    InstitutionAccountId: null;
    InstitutionAccountIds: any[];
    Participants: any[];
    ExpirationDate: string;
    FareMediaTypeExternalIdentifier: number;
    ParticipantId: null;
    BlockDate: null;
    HasVirtualCard: boolean;
    PrimaryAccountId: null;
    AssociationType: number;
    ReplacedTransitAccountId: null;
    OrderDetailId: null;
    ReplacedTransitAccountPrintedCardNumber: null;
    AssociationDescription: null;
    PaymentAccountReference: null;
    ParticipantIdentifier: null;
    ParticipantFirstName: null;
    ParticipantLastName: null;
}

interface GetTransitAccountsData {
    Result: GetTransitAccountsResult[];
    TotalCount: number;
}

export async function getTransitAccount(cookies?:string):Promise<GetTransitAccountsData>{
    return apiRequest<GetTransitAccountsData>("Api/CustomerAccountApi/GetTransitAccounts", "POST", cookies)
}

export interface GetTransitAccountProductsPurse{
    Id: number;
    Name: string;
    Description: string;
    Type: number;
    Price: number;
    IsActive: boolean;
    ValidFrom: string;
    ValidTo: string;
    RemainingValue: number;
    RefundValue: number;
    IsPreTax: boolean;
    ExternalIdentifier: number;
    ActivateUntil: null;
    NumberOfTrips: null;
    AccountId: number;
    GroupSize: null;
}

export interface GetTransitAccountProductsData{
    Passes: [];
    Purse: GetTransitAccountProductsPurse[];
    PreTaxPurse: [];
}

export async function GetTransitAccountProducts(transitAccountId:number, cookies?:string):Promise<GetTransitAccountProductsData>{
    return apiRequest<GetTransitAccountProductsData>("Api/CustomerAccountApi/GetTransitAccountProducts", "POST", cookies, { TransitAccountId: transitAccountId }, "application/x-www-form-urlencoded; charset=UTF-8")
}


export interface Transaction {
    AppliedCapping: string | null;
    DeviceNumber: number | null;
    LineName: string | null;
    LineNumber: number | null;
    NumberOfPersons: number | null;
    OperatorId: number;
    PurseBalance: number | null;
    PurseBalancePreTax: number | null;
    PurseCredit: number | null;
    PurseCreditPreTax: number | null;
    Result: "Ok" | "ErrorInsufficientCredit" | "ErrorController" | "ErrorCiAlreadyDenied" | string;
    ResultId: number | null;
    SalesChannelId: number | null;
    SalesChannel: string | null;
    StopName: string | null;
    StopNumber: number | null;
    TicketExternalNumber: number;
    TicketName: string;
    Timestamp: string; // ISO 8601 Date string
    TransactionId: string; // UUID
    TransactionType: "Boarding" | "Charge" | "Transfer" | "Use" | "83" | "FareMediaSale" | "Load" | string ;
    TransactionTypeId: number;
    ValidFrom: string | null;  // ISO 8601 Date string
    ValidTo: string | null;    // ISO 8601 Date string
    VehicleNumber: number | null;
}

export interface GetTransactionHistoryData {
    Transaction: Transaction;
    RetailLocation: any | null;
}

export async function getTransitHistory(transitAccountId:number, take:number = 50, cookies?:string):Promise<GetTransactionHistoryData[]>{
    return apiRequest<GetTransactionHistoryData[]>("Api/CustomerAccountApi/GetTransactionHistory", "POST", cookies, { TransitAccountId: transitAccountId, Take: take }, "application/x-www-form-urlencoded; charset=UTF-8");
}


export interface CapingPotResult {
    PotId: number;
    Name: string;
    ValidFrom: string; // ISO 8601 Date string
    ValidTo: string;   // ISO 8601 Date string
    Amount: number;
    CurrentValue: number;
    MissingValue: number;
    Description: string;
}

export interface GetCappingPotsByTransitAccountData {
    Result: CapingPotResult[];
    TotalCount: number;
}

export async function getCappingPotsbyTransitAccount(transitAccountId:number, cookies?:string):Promise<GetCappingPotsByTransitAccountData>{
    return apiRequest<GetCappingPotsByTransitAccountData>("Api/CustomerAccountApi/GetCappingPotsByTransitAccount", "POST", cookies, { TransitAccountId: transitAccountId }, "application/x-www-form-urlencoded; charset=UTF-8")
}

export interface GetAutoloadsByTransitAccountIdData{
    Id: number;
    ProductId: number;
    AutoloadType: number;
    CustomerAccountId: number;
    InstitutionAccountId: number | null;
    FundingSourceId: number;
    BackupFundingSourceId: number | null;
    AutoloadThresholdValue: number;
    AutoloadValue: number;
    SuspendedFrom: string | null;
    SuspendedTo: string | null;
    PartialAutoLoadValue: number;
    MultipleFundingSources: any[];
    PeriodDayOfMonth: number;
    PeriodRunDate: string | null;  // ISO 8601 Date String
    AutoloadLimit: number | null;
    AutoloadResetPeriod: number | null;
}

export async function getAutoloadsByTransitAccountId(transitAccountId:number, cookies?:string){
    return apiRequest<GetAutoloadsByTransitAccountIdData[]>("Api/ProductsApi/GetAutoloadsByTransitAccountId", "POST", cookies, { TransitAccountId: transitAccountId }, "application/x-www-form-urlencoded; charset=UTF-8")
}

export interface SaleItem{
    Balance: number;
    ExternalIdentifier: number;
    FareMediaId: string;
    FareMediaType: number;
    FareProductId: number;
    GroupSize: any | null;
    Notes: string;
    PreTaxBalance: number;
    Price: number;
    PrintedCardNumber: string;
    ProductId: number;
    SaleItemType: number;
    TicketName: string;
    TransitAccountId: number;
    ValidFrom: string | null;
    VaildTo: string | null;
    VanpoolGroupId: string;
}
export interface PointOfSale {
    SalesChannelId: number;
    LocationNumber: number | null;
    DeviceNumber: number | null;
    SalesPersonNumber: number | null;
    MerchantId: number | null;
    MerchantName: string;
    MerchantRetailer: string;
    NetworkReference: string;
    SalesPersonEmail: string;
    MountingPlateNumber: number | null;
    VehicleNumber: number | null;
}

export interface Payment {
    PaymentNumber: string;
    Amount: number;
    PaymentMethod: number;
    CreditCardNetwork: number;
    PaymentReference: string;
    PaymentToken: string;
    IsPreTaxPayment: boolean;
    FundingSourceId: number;
    BankingServiceToken: string | null;
    PaymentProviderReference: string;
    MaskedPan: string;
    FareMediaId: string | null;
    PrintedCardNumber: string | null;
    PayPalData: any | null; // Use a specific type if you know the PayPal object structure
}

export interface getSaleBySaleTransactionIdData {
    AssociationType: any|null;
    CancellationDate: any|null;
    CancellationSaleTransactionId: any|null;
    CancelledBy: any|null;
    ContactData: any|null;
    CustomerAccountId: number;
    InstitutionAccountId: any|null;
    IsCancelled: boolean;
    IsOrganizational: boolean;
    JodId: any|null;
    Notes: string;
    OperatorId: number;
    OrderId: any|null;
    Payments: Payment[];
    PointOfSale: PointOfSale;
    ReceiptReference: string;
    Refunds: any[] | null;
    SaleDate: string;
    SaleItems: SaleItem[];
    SaleTransactionId: string;
    SaleType: number;
}

export async function getSaleBySaleTransactionId(transactionId: string, cookies?:string):Promise<getSaleBySaleTransactionIdData>{
    return apiRequest<getSaleBySaleTransactionIdData>("Api/CustomerAccountApi/GetSaleBySaleTransactionId", "POST", cookies, {SaleTransactionId: transactionId}, "application/x-www-form-urlencoded; charset=UTF-8");
}

export interface GetCustomerAccountByIdFundingSourcesResult{
    Id: number;
    MaskedPan: string;
    Expiry: string;
    isDefault: boolean;
    CardType: number;
    FundingSourceType: number;
    CardTypeName: string;
    CreditCardNetwork: number;
    Name: string;
    IsBlocked: boolean;
    BlockDate: any | null;
    TransitAccountId: any | null;
}

export interface GetCustomerAccountByIdFundingSourcesData{
    Result: GetCustomerAccountByIdFundingSourcesResult[];
    TotalCount: number;
}

export async function getCustomerAccountByIdFundingSources(customerAccountId:number, cookies?:string):Promise<GetCustomerAccountByIdFundingSourcesData>{
    return apiRequest<GetCustomerAccountByIdFundingSourcesData>("Api/CustomerAccountApi/GetCustomerAccountByIdFundingSources","POST", cookies, { CustomerAccountId: customerAccountId }, "application/x-www-form-urlencoded; charset=UTF-8")
}

export async function getCanAddPaymentMethods(cookies?:string):Promise<boolean>{
    return apiRequest<boolean>("api/CustomerAccountApi/GetCanAddPaymentMethods", "POST", cookies, undefined, "application/x-www-form-urlencoded; charset=UTF-8")
}

export interface PostAddCardValueToShoppingCartDataCardHolderID{
}
export interface PostAddCardValueToShoppingCartDataParticipantID{
    "Id": string,
    "CartItemId": string,
    "ParticipantId": number,
    "DateCreated": string,
    "DateModified": string
}
export interface PostAddCardValueToShoppingCartDataProducts{
    "Id": string,
    "CartItemId": string,
    "Quantity": number,
    "Price": number,
    "DateCreated": string,
    "DateModified": string,
    "ProductId": number,
    "FareProduct": null,
    "ValidFrom": string|null,
    "ValidTo": string|null,
    "ValidityGroup": null,
    "GroupSize": number|null,
    "CardholderId": number|null,
    "VanpoolGroupId": number|null,
    "Notes": string|null
}
export interface PostAddCardValueToShoppingCartData{
    "Id": string,
    "CartId": string,
    "Quantity": number,
    "Price": number|null,
    "DateCreated": string,
    "DateModified": string,
    "ProductId": number|null,
    "FareProduct": number|null,
    "FareMediaTypeId": number|null,
    "FareMediaId": string|null,
    "FareMedia": string|null,
    "PrintedCardNumber": string,
    "Products": PostAddCardValueToShoppingCartDataProducts[] | null,
    "ParticipantIds":PostAddCardValueToShoppingCartDataParticipantID[],
    "CardHolderIds":PostAddCardValueToShoppingCartDataCardHolderID[] | null,
    "ReplacedCardNumber": string|null,
    "ReplacementMediaTypeId": number|null,
    "AssociationType": number
}

export async function PostAddCardValueToShoppingCart(transitAccountId:number, amount:number, __RequestVerificationToken:string, cookies?:string):Promise<PostAddCardValueToShoppingCartData>{
    return apiRequest<PostAddCardValueToShoppingCartData>("Api/ShoppingCartApi/PostAddCardValueToShoppingCart", "POST", cookies, {TransitAccountID: transitAccountId , Amount: amount}, "application/x-www-form-urlencoded; charset=UTF-8", __RequestVerificationToken)}

export async function DeleteItem(id:string, products:GetShoppingCartItemsProducts[], __RequestVerificationToken:string, cookies?:string):Promise<String>{
    return apiRequest<String>("Api/ShoppingCartApi/DeleteItem", "POST", cookies, {Id: id, Products: JSON.stringify(products)}, "application/x-www-form-urlencoded; charset=UTF-8", __RequestVerificationToken)}

export interface GetShoppingCartItemsParticipantIds {
    Id: string;
    CartItemId: string;
    ParticipantId: number;
    DateCreated: string;
    DateModified: string;
}

export interface GetShoppingCartItemsProducts {
    Id: string;
    CartItemId: string;
    Quantity: number;
    Price: number;
    DateCreated: string;
    DateModified: string;
    ProductId: number;
    FareProduct: string | null;
    ValidFrom: string | null;
    ValidTo: string | null;
    ValidityGroup: number | null;
    GroupSize: number | null;
    CardholderId: string | null;
    VanpoolGroupId: string | null;
    Notes: string | null;
}

export interface GetShoppingCartItems {
    Id: string;
    CartId: string;
    Quantity: number;
    Price: number | null;
    DateCreated: string;
    DateModified: string;
    ProductId: string | null;
    FareProduct: string | null;
    FareMediaTypeId: number | null;
    FareMediaId: string;
    FareMedia: string | null;
    PrintedCardNumber: string;
    Products: GetShoppingCartItemsProducts[];
    ParticipantIds: GetShoppingCartItemsParticipantIds[];
    CardHolderIds: unknown[];
    ReplacedCardNumber: string | null;
    ReplacementMediaTypeId: number | null;
    AssociationType: number;
}

export interface GetShoppingCartData {
    Id: string;
    UserId: number;
    InstitutionUserId: number;
    SuperUserId: number;
    InstitutionId: number;
    ShippingAddressId: number;
    DateCreated: string;
    DateUpdated: string;
    Items: GetShoppingCartItems[];
    FundingSources: unknown[];
    FailedProcessing: boolean;
    ErrorMessage: string | null;
    IsBulkSale: boolean;
    BulkCsv: string | null;
    JobId: number;
    ParticipantGroupId: string | null;
    IsPreTax: boolean | null;
    Notes: string | null;
    InvoiceNumber: string | null;
    ContactData: unknown | null;
    ShippingAddress: string | null;
}

export async function GetShoppingCart(cookies?:string):Promise<GetShoppingCartData>{
    return apiRequest<GetShoppingCartData>("api/ShoppingCartApi/GetShoppingCart", "POST", cookies, undefined, "application/json; charset=utf-8")}

export interface SalesTransactionData {
    createFundingSource: boolean;
    form: unknown | null; // Replace `unknown` with a form/redirect interface if you ever see a non-null payload
    salesTransactionId: string;
}

export interface PaymentMethod{
    Description: string
    Id: number
    IsDefault: boolean
    Balance: number
    Type: string
    PaymentAmount: number
}

export async function PostShoppingCartCheckoutCustomer(shippingAddressId: number, paymentMethods: PaymentMethod[], __RequestVerificationToken: string, cookies?: string):Promise<SalesTransactionData>{
    return apiRequest<SalesTransactionData>("api/ShoppingCartApi/PostShoppingCartCheckoutCustomer", "POST", cookies, {ShippingAddressId:shippingAddressId, PaymentMethods:paymentMethods}, "application/x-www-form-urlencoded; charset=UTF-8", __RequestVerificationToken)}