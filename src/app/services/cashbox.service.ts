import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';

export type CashTransactionType = 'INCOME' | 'EXPENSE';

export type CashCategory =
  | 'CLIENT_PAYMENT'
  | 'SUPPLIER_PAYMENT'
  | 'SALARY'
  | 'TRANSPORT'
  | 'CUSTOMS'
  | 'RENT'
  | 'UTILITIES'
  | 'OTHER_INCOME'
  | 'OTHER_EXPENSE';

export type ConversionSourceType = 'UZS' | 'Perechisleniya' | 'Karta';

export interface CashConversionDto {
  id?: number;
  sourceType: ConversionSourceType | string;
  targetCurrency: string;
  amountUzs: number;
  exchangeRate: number;
  resultUsd?: number;
}

export interface ClientDebt {
  clientId: number;
  clientName: string;
  debtUzs: number;
  debtUsd: number;
}

export interface CashTransaction {
  id: number;
  type: CashTransactionType;
  category: CashCategory;
  transactionDate: string;
  clientId?: number | null;
  clientName?: string | null;
  orderId?: number | null;
  supplierId?: number | null;
  supplierName?: string | null;
  purchaseId?: number | null;
  employeeId?: number | null;
  employeeName?: string | null;
  counterpartyName: string;
  cashUzs?: number | null;
  cashUsd?: number | null;
  transferUzs?: number | null;
  transferFrom?: string | null;
  cardUzs?: number | null;
  cardType?: string | null;
  exchangeRate?: number | null;
  conversionUzs?: number | null;
  conversionUsd?: number | null;
  totalUsd?: number | null;
  conversions?: CashConversionDto[];
  description?: string | null;
  createdByName?: string | null;
  createdOn?: string | null;
}

export interface CashTransactionDto {
  type: CashTransactionType;
  category: CashCategory;
  transactionDate?: string;
  clientId?: number | null;
  orderId?: number | null;
  supplierId?: number | null;
  purchaseId?: number | null;
  employeeId?: number | null;
  cashUzs?: number | null;
  cashUsd?: number | null;
  transferUzs?: number | null;
  transferFrom?: string | null;
  cardUzs?: number | null;
  cardType?: string | null;
  exchangeRate?: number | null;
  conversionUzs?: number | null;
  conversions?: CashConversionDto[];
  description?: string | null;
}

export interface CashBalance {
  key: string;
  label: string;
  currency: string;
  totalIncome: number;
  totalExpense: number;
  balance: number;
}

export interface CashFilter {
  type?: CashTransactionType | null;
  category?: CashCategory | null;
  dateFrom?: string | null;
  dateTo?: string | null;
}

export interface CashboxApiResult<T> {
  success: boolean;
  message: string;
  object: T;
  warning?: boolean;
}

export const CASH_TYPE_LABELS: Record<CashTransactionType, string> = {
  INCOME:  'Kirim',
  EXPENSE: 'Chiqim',
};

export const CASH_CATEGORY_LABELS: Record<CashCategory, string> = {
  CLIENT_PAYMENT:   'Mijoz to\'lovi',
  SUPPLIER_PAYMENT: 'Yetkazib beruvchiga to\'lov',
  SALARY:           'Xodim oyligi',
  TRANSPORT:        'Transport xarajati',
  CUSTOMS:          'Bojxona xarajati',
  RENT:             'Ijara xarajati',
  UTILITIES:        'Kommunal xarajat',
  OTHER_INCOME:     'Boshqa kirim',
  OTHER_EXPENSE:    'Boshqa chiqim',
};

export const INCOME_CATEGORIES: readonly CashCategory[] = [
  'CLIENT_PAYMENT',
  'OTHER_INCOME',
];

export const EXPENSE_CATEGORIES: readonly CashCategory[] = [
  'SUPPLIER_PAYMENT',
  'SALARY',
  'TRANSPORT',
  'CUSTOMS',
  'RENT',
  'UTILITIES',
  'OTHER_EXPENSE',
];

export const CARD_TYPES: readonly string[] = [
  'Uzkart',
  'Humo',
  'O\'tkazma',
  'Visa',
  'Mastercard',
];

export const CONVERSION_SOURCES: readonly ConversionSourceType[] = [
  'UZS',
  'Perechisleniya',
  'Karta',
];

@Injectable({ providedIn: 'root' })
export class CashboxService {
  private readonly base = `${environment.apiUrl}/cashbox`;

  constructor(private http: HttpClient) {}

  getAll(filter?: CashFilter): Observable<CashTransaction[]> {
    let params = new HttpParams();
    if (filter?.type)     params = params.set('type', filter.type);
    if (filter?.category) params = params.set('category', filter.category);
    if (filter?.dateFrom) params = params.set('dateFrom', filter.dateFrom);
    if (filter?.dateTo)   params = params.set('dateTo', filter.dateTo);

    return this.http
      .get<CashboxApiResult<CashTransaction[]>>(`${this.base}/list`, { params })
      .pipe(map(res => res.object ?? []));
  }

  getById(id: number): Observable<CashTransaction> {
    return this.http
      .get<CashboxApiResult<CashTransaction>>(`${this.base}/${id}`)
      .pipe(map(res => res.object));
  }

  getBalances(): Observable<CashBalance[]> {
    return this.http
      .get<CashboxApiResult<CashBalance[]>>(`${this.base}/balances`)
      .pipe(map(res => res.object ?? []));
  }

  getClientDebt(clientId: number, excludeTransactionId?: number): Observable<ClientDebt> {
    let params = new HttpParams();
    if (excludeTransactionId != null) {
      params = params.set('excludeTransactionId', String(excludeTransactionId));
    }
    return this.http
      .get<CashboxApiResult<ClientDebt>>(`${this.base}/client-debt/${clientId}`, { params })
      .pipe(map(res => res.object));
  }

  add(dto: CashTransactionDto): Observable<CashboxApiResult<CashTransaction>> {
    return this.http.post<CashboxApiResult<CashTransaction>>(`${this.base}/add`, dto);
  }

  edit(id: number, dto: CashTransactionDto): Observable<CashboxApiResult<CashTransaction>> {
    return this.http.put<CashboxApiResult<CashTransaction>>(`${this.base}/edit/${id}`, dto);
  }

  delete(id: number): Observable<CashboxApiResult<null>> {
    return this.http.delete<CashboxApiResult<null>>(`${this.base}/delete/${id}`);
  }
}
