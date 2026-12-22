import { Component, Inject, OnInit } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { ToastService } from '../../../services/toast.service';
import { SupplierService, Supplier } from '../../../services/supplier.service';
import { Purchase, PurchaseService, PurchaseDto } from '../../../services/purchase.service';
import { ProductService, Product } from '../../../services/product.service';
import { SettingsItem, SettingsService, isSomCurrency } from '../../../services/settings.service';

export interface PurchaseFormResult {
  id?: number;
  dto: PurchaseDto;
  alreadySaved?: boolean;
}

@Component({
  selector: 'app-add-edit-purchase-form',
  templateUrl: './add-edit-purchase-form.component.html',
  styleUrls: ['./add-edit-purchase-form.component.scss']
})
export class AddEditPurchaseFormComponent implements OnInit {
  isEdit: boolean;
  readOnly: boolean;
  purchase: Purchase | null;
  form: FormGroup;
  suppliers: Supplier[] = [];
  products: Product[] = [];
  paymentTypes: SettingsItem[] = [];
  deliveryTypes: SettingsItem[] = [];
  currencies: SettingsItem[] = [];
  selectedFileName = '';
  uploading = false;
  saving = false;
  savedId: number | null = null;
  private onSaved?: () => void;

  constructor(
    private fb: FormBuilder,
    private supplierService: SupplierService,
    private purchaseService: PurchaseService,
    private productService: ProductService,
    private settingsService: SettingsService,
    private toast: ToastService,
    private dialogRef: MatDialogRef<AddEditPurchaseFormComponent>,
    @Inject(MAT_DIALOG_DATA) public data: Record<string, any> | null
  ) {
    const purchase: Purchase | null = data?.['purchase'] ?? null;
    this.purchase = purchase;
    this.readOnly = !!data?.['readOnly'];
    this.isEdit = !!(purchase?.id ?? data?.['purchase_id'] ?? data?.['id']);
    this.onSaved = data?.['onSaved'];

    const existingItems: any[] = purchase?.items?.length
      ? purchase.items
      : (data?.['items']?.length
          ? data['items']
          : (purchase?.product
              ? [{ product: purchase.product, price: purchase.price, amount: purchase.amount, currency: purchase.currency }]
              : []));

    this.form = this.fb.group({
      supplierId:        [purchase?.supplier?.id ?? data?.['supplier']?.['id'] ?? null, Validators.required],
      deliveryTypeId:    [purchase?.deliveryType?.id ?? data?.['delivery_type']?.['id'] ?? null],
      paymentTypeId:     [purchase?.paymentType?.id ?? data?.['payment_type']?.['id'] ?? null],
      transportExpenses: [purchase?.transportExpenses ?? data?.['transport_expenses'] ?? null, Validators.min(0)],
      customsExpenses:   [purchase?.customsExpenses ?? data?.['customs_expenses'] ?? null, Validators.min(0)],
      items: this.fb.array(
        existingItems.length
          ? existingItems.map(i => this.buildItem(
              i.product?.id ?? null,
              i.price ?? null,
              i.amount ?? null,
              i.currency?.id ?? i.currencyId ?? purchase?.currency?.id ?? null
            ))
          : [this.buildItem()]
      ),
    });
  }

  get items(): FormArray {
    return this.form.get('items') as FormArray;
  }

  buildItem(productId: any = null, price: any = null, amount: any = null, currencyId: any = null): FormGroup {
    return this.fb.group({
      productId:  [productId,  Validators.required],
      price:      [price,      [Validators.required, Validators.min(0)]],
      currencyId: [currencyId],
      amount:     [amount,     Validators.min(0)],
    });
  }

  addItem(): void {
    this.items.push(this.buildItem());
  }

  removeItem(i: number): void {
    if (this.items.length > 1) this.items.removeAt(i);
  }

  totalAmount(i: number): number {
    const g = this.items.at(i) as FormGroup;
    const p = +(g.get('price')?.value ?? 0);
    const a = +(g.get('amount')?.value ?? 0);
    return p * a;
  }

  private itemCurrencyName(i: number): string {
    const g = this.items.at(i) as FormGroup;
    const cid = g.get('currencyId')?.value as number | null;
    if (!cid) return '';
    return this.currencies.find(c => c.id === cid)?.name ?? '';
  }

  isUsdCurrency(name?: string | null): boolean {
    return (name ?? '').trim().toUpperCase() === 'USD';
  }

  isUzsCurrency(name?: string | null): boolean {
    return isSomCurrency(name ?? '');
  }

  rowTotalUsd(i: number): number | null {
    if (!this.isUsdCurrency(this.itemCurrencyName(i))) return null;
    return this.totalAmount(i);
  }

  rowTotalUzs(i: number): number | null {
    if (!this.isUzsCurrency(this.itemCurrencyName(i))) return null;
    return this.totalAmount(i);
  }

  get grandTotalUsd(): number {
    return this.items.controls.reduce((sum, _, i) => sum + (this.rowTotalUsd(i) ?? 0), 0);
  }

  get grandTotalUzs(): number {
    return this.items.controls.reduce((sum, _, i) => sum + (this.rowTotalUzs(i) ?? 0), 0);
  }

  get grandQty(): number {
    return this.items.controls.reduce((sum, g) => sum + +(g.get('amount')?.value ?? 0), 0);
  }

  get detailItems(): { productName: string; price: number; currencyName: string; amount: number; totalUsd: number | null; totalUzs: number | null }[] {
    if (!this.purchase) return [];
    if (this.purchase.items?.length) {
      return this.purchase.items.map(i => {
        const price = Number(i.price ?? 0);
        const amount = Number(i.amount ?? 0);
        const currencyName = i.currency?.name ?? this.purchase?.currency?.name ?? '—';
        const total = price * amount;
        return {
          productName:  i.product?.productName ?? '—',
          price,
          currencyName,
          amount,
          totalUsd:     this.isUsdCurrency(currencyName) ? total : null,
          totalUzs:     this.isUzsCurrency(currencyName) ? total : null,
        };
      });
    }
    if (this.purchase.product) {
      const price = Number(this.purchase.price ?? 0);
      const amount = Number(this.purchase.amount ?? 0);
      const currencyName = this.purchase.currency?.name ?? '—';
      const total = price * amount;
      return [{
        productName:  this.purchase.product.productName ?? '—',
        price,
        currencyName,
        amount,
        totalUsd:     this.isUsdCurrency(currencyName) ? total : null,
        totalUzs:     this.isUzsCurrency(currencyName) ? total : null,
      }];
    }
    return [];
  }

  get detailGrandQty(): number {
    return this.detailItems.reduce((sum, i) => sum + i.amount, 0);
  }

  get detailGrandTotalUsd(): number {
    return this.detailItems.reduce((sum, i) => sum + (i.totalUsd ?? 0), 0);
  }

  get detailGrandTotalUzs(): number {
    return this.detailItems.reduce((sum, i) => sum + (i.totalUzs ?? 0), 0);
  }

  ngOnInit(): void {
    if (this.readOnly && this.purchase) return;

    this.supplierService.getAll().subscribe({
      next: s => {
        const active = s.filter(x => x.isActive === 'A');
        const current = this.purchase?.supplier;
        if (current && !active.some(x => x.id === current.id)) {
          const found = s.find(x => x.id === current.id);
          if (found) active.unshift(found);
        }
        this.suppliers = active;
      },
    });
    this.productService.getAll().subscribe({ next: p => this.products = p });
    this.settingsService.getPaymentTypes().subscribe({ next: l => this.paymentTypes = l });
    this.settingsService.getDeliveryTypes().subscribe({ next: l => this.deliveryTypes = l });
    this.settingsService.getCurrencies().subscribe({ next: l => this.currencies = l });

    const existingId = this.purchase?.id ?? this.data?.['purchase_id'] ?? this.data?.['id'];
    if (this.isEdit && existingId && !this.purchase && !(this.data?.['items']?.length)) {
      this.purchaseService.getById(existingId).subscribe({
        next: p => {
          if (!p) return;
          this.purchase = p;
          this.form.patchValue({
            supplierId:        p.supplier?.id ?? null,
            deliveryTypeId:    p.deliveryType?.id ?? null,
            paymentTypeId:     p.paymentType?.id ?? null,
            transportExpenses: p.transportExpenses ?? null,
            customsExpenses:   p.customsExpenses ?? null,
          });
          if (p.items?.length) {
            this.items.clear();
            p.items.forEach(i =>
              this.items.push(this.buildItem(
                i.product?.id ?? null,
                i.price ?? null,
                i.amount ?? null,
                i.currency?.id ?? p.currency?.id ?? null
              ))
            );
          }
        },
      });
    }
  }

  productName(id: number): string {
    return this.products.find(p => p.id === id)?.productName ?? '';
  }

  onFileChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length) return;
    const file = input.files[0];
    this.selectedFileName = file.name;
    this.uploading = true;
    this.purchaseService.uploadCertificate(file).subscribe({
      next: path => { this.form.patchValue({ certificatePath: path }); this.uploading = false; },
      error: () => { this.uploading = false; this.selectedFileName = ''; },
    });
  }

  cancel(): void { this.dialogRef.close(); }

  private buildDto(): PurchaseDto {
    const v = this.form.value;
    return {
      supplierId:        v.supplierId,
      deliveryTypeId:    v.deliveryTypeId ?? undefined,
      paymentTypeId:     v.paymentTypeId ?? undefined,
      transportExpenses: v.transportExpenses ?? undefined,
      customsExpenses:   v.customsExpenses ?? undefined,
      items:             (v.items as any[])
        .filter(i => i.productId != null)
        .map(i => ({
          productId:  i.productId,
          price:      i.price,
          amount:     i.amount ?? undefined,
          currencyId: i.currencyId ?? undefined,
        })),
    };
  }

  saqlash(): void {
    this.form.get('supplierId')?.markAsTouched();
    if (this.form.get('supplierId')?.invalid) return;

    this.saving = true;
    const dto = this.buildDto();
    const existingId = this.savedId ?? this.purchase?.id ?? this.data?.['purchase_id'] ?? this.data?.['id'];

    if (existingId) {
      this.purchaseService.edit(existingId, dto).subscribe({
        next: res => {
          this.saving = false;
          this.savedId = existingId;
          this.toast.showResult(res);
          this.onSaved?.();
        },
        error: () => { this.saving = false; this.toast.error('Xato yuz berdi'); },
      });
    } else {
      this.purchaseService.add(dto).subscribe({
        next: res => {
          this.saving = false;
          this.savedId = (res as any).object ?? null;
          this.toast.showResult(res);
          this.onSaved?.();
        },
        error: () => { this.saving = false; this.toast.error('Xato yuz berdi'); },
      });
    }
  }

  submit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const existingId = this.purchase?.id ?? this.data?.['purchase_id'] ?? this.data?.['id'];
    const result: PurchaseFormResult = {
      id: this.savedId ?? existingId,
      dto: this.buildDto(),
      alreadySaved: !!this.savedId,
    };
    this.dialogRef.close(result);
  }
}



