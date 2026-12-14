import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';

export interface PurchaseSupplier {
  id: number;
  legalName: string;
  brandName: string;
}

export interface PurchaseProduct {
  id: number;
  productName: string;
}

export interface PurchaseItem {
  id: number;
  product: PurchaseProduct;
  price: number;
  amount?: number;
  currency?: PurchaseSettingsItem | null;
}

export interface PurchaseItemDto {
  productId: number;
  price: number;
  amount?: number;
  currencyId?: number;
}

export interface PurchaseSettingsItem {
  id: number;
  name: string;
}

export interface Purchase {
  id: number;
  items: PurchaseItem[];
  product?: PurchaseProduct | null;
  price?: number;
  amount?: number;
  brand: string;
  country: string;
  deliveryType?: PurchaseSettingsItem | null;
  paymentType?: PurchaseSettingsItem | null;
  currency?: PurchaseSettingsItem | null;
  transportExpenses?: number;
  customsExpenses?: number;
  status: string;
  state: string;
  supplier: PurchaseSupplier;
  createdOn?: string;
}

export interface PurchaseDto {
  supplierId: number;
  country?: string;
  brand?: string;
  deliveryTypeId?: number;
  paymentTypeId?: number;
  currencyId?: number;
  certificatePath?: string;
  transportExpenses?: number;
  customsExpenses?: number;
  items: PurchaseItemDto[];
}

interface ApiResult<T> {
  success: boolean;
  message: string;
  object: T;
  warning?: boolean;
}

@Injectable({ providedIn: 'root' })
export class PurchaseService {
  private readonly base = `${environment.apiUrl}/purchases`;

  constructor(private http: HttpClient) {}

  getAll(): Observable<Purchase[]> {
    return this.http.get<ApiResult<Purchase[]>>(`${this.base}/list`).pipe(
      map(res => res.object ?? [])
    );
  }

  getById(id: number): Observable<Purchase> {
    return this.http.get<ApiResult<Purchase>>(`${this.base}/${id}`).pipe(
      map(res => res.object)
    );
  }

  add(dto: PurchaseDto): Observable<ApiResult<null>> {
    return this.http.post<ApiResult<null>>(`${this.base}/add`, dto);
  }

  edit(id: number, dto: PurchaseDto): Observable<ApiResult<null>> {
    return this.http.put<ApiResult<null>>(`${this.base}/edit/${id}`, dto);
  }

  delete(id: number): Observable<ApiResult<null>> {
    return this.http.delete<ApiResult<null>>(`${this.base}/delete/${id}`);
  }

  getActive(): Observable<Purchase[]> {
    return this.getAll().pipe(
      map(list => list.filter(p => p.state === 'ACTIVE'))
    );
  }

  reject(id: number): Observable<ApiResult<null>> {
    return this.http.put<ApiResult<null>>(`${this.base}/reject/${id}`, {});
  }

  uploadCertificate(file: File): Observable<string> {
    const form = new FormData();
    form.append('file', file);
    return this.http
      .post<ApiResult<string>>(`${this.base}/upload-certificate`, form)
      .pipe(map(res => res.object));
  }
}

