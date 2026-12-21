import { Component, Inject, OnInit } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import {
  CARD_TYPES,
  CASH_CATEGORY_LABELS,
  CASH_TYPE_LABELS,
  CONVERSION_SOURCES,
  CashCategory,
  CashConversionDto,
  CashTransaction,
  CashTransactionDto,
  CashTransactionType,
  CashboxService,
  ClientDebt,
  ConversionSourceType,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
} from '../../../services/cashbox.service';
import { Client, CustomerService } from '../../../services/customer.service';
import { Employee, EmployeeService } from '../../../services/employee.service';
import { Order, OrderService } from '../../../services/order.service';
import { Purchase, PurchaseService } from '../../../services/purchase.service';
import { SettingsService } from '../../../services/settings.service';
import { Supplier, SupplierService } from '../../../services/supplier.service';

export interface CashboxDialogData {
  transaction?: CashTransaction;
  defaultType?: CashTransactionType;
  readOnly?: boolean;
}

export interface CashboxFormResult {
  id?: number;
  dto: CashTransactionDto;
}

@Component({
  selector: 'app-add-edit-cashbox-form',
  templateUrl: './add-edit-cashbox-form.component.html',
  styleUrls: ['./add-edit-cashbox-form.component.scss'],
})
export class AddEditCashboxFormComponent implements OnInit {
  readonly isEdit: boolean;
  readonly readOnly: boolean;
  readonly transaction: CashTransaction | null;
  readonly form: FormGroup;

  readonly typeLabels = CASH_TYPE_LABELS;
  readonly categoryLabels = CASH_CATEGORY_LABELS;
  readonly cardTypes = CARD_TYPES;
  readonly conversionSources = CONVERSION_SOURCES;

  clients: Client[] = [];
  orders: Order[] = [];
  suppliers: Supplier[] = [];
  purchases: Purchase[] = [];
  employees: Employee[] = [];
  clientDebt: ClientDebt | null = null;
  debtLoading = false;
  private lastMainRate: number | null = null;

  constructor(
    private fb: FormBuilder,
    private cashboxService: CashboxService,
    private settingsService: SettingsService,
    private customerService: CustomerService,
    private orderService: OrderService,
    private supplierService: SupplierService,
    private purchaseService: PurchaseService,
    private employeeService: EmployeeService,
    private dialogRef: MatDialogRef<AddEditCashboxFormComponent, CashboxFormResult>,
    @Inject(MAT_DIALOG_DATA) public data: CashboxDialogData | null,
  ) {
    const tx = data?.transaction ?? null;
    this.transaction = tx;
    this.readOnly = !!data?.readOnly;
    this.isEdit = !!tx;

    const initialType: CashTransactionType = tx?.type ?? data?.defaultType ?? 'INCOME';
    const initialCategory: CashCategory = tx?.category ?? (initialType === 'INCOME' ? 'CLIENT_PAYMENT' : 'SUPPLIER_PAYMENT');
    const existingConversions = tx?.conversions ?? [];
    this.lastMainRate = tx?.exchangeRate ?? null;

    this.form = this.fb.group({
      type:            [initialType, Validators.required],
      category:        [initialCategory, Validators.required],
      transactionDate: [this.toDateInput(tx?.transactionDate), Validators.required],
      clientId:        [tx?.clientId ?? null],
      orderId:         [tx?.orderId ?? null],
      supplierId:      [tx?.supplierId ?? null],
      purchaseId:      [tx?.purchaseId ?? null],
      employeeId:      [tx?.employeeId ?? null],
      cashUzs:         [tx?.cashUzs ?? null, Validators.min(0)],
      cashUsd:         [tx?.cashUsd ?? null, Validators.min(0)],
      transferUzs:     [tx?.transferUzs ?? null, Validators.min(0)],
      transferFrom:    [tx?.transferFrom ?? ''],
      cardUzs:         [tx?.cardUzs ?? null, Validators.min(0)],
      cardType:        [tx?.cardType ?? null],
      exchangeRate:    [tx?.exchangeRate ?? null, Validators.min(0)],
      description:     [tx?.description ?? ''],
      conversions:     this.fb.array(
        existingConversions.length
          ? existingConversions.map(c => this.buildConversionGroup(c.sourceType, c.targetCurrency, c.amountUzs, c.exchangeRate))
          : [
              this.buildConversionGroup('UZS', 'USD', null, tx?.exchangeRate ?? null),
              this.buildConversionGroup('Perechisleniya', 'USD', null, tx?.exchangeRate ?? null),
            ]
      ),
    });
  }

  ngOnInit(): void {
    if (this.transaction?.clientId) {
      this.loadClientDebt(this.transaction.clientId);
    }
    if (this.readOnly) return;

    if (!this.form.get('exchangeRate')?.value) {
      this.settingsService.getCurrencyRates().subscribe({
        next: rates => {
          const usdRate = rates.find(r => r.currency?.name?.toUpperCase() === 'USD');
          if (usdRate && !this.form.get('exchangeRate')?.value) {
            this.form.patchValue({ exchangeRate: usdRate.rate });
            this.syncConversionRates(usdRate.rate);
            this.lastMainRate = usdRate.rate;
          }
        },
      });
    }

    this.customerService.getAll().subscribe({
      next: list => {
        const active = list.filter(c => c.state === 'ACTIVE');
        if (this.transaction?.clientId && !active.some(c => c.id === this.transaction?.clientId)) {
          const existing = list.find(c => c.id === this.transaction?.clientId);
          if (existing) active.unshift(existing);
        }
        this.clients = active;
      },
    });

    this.orderService.getAll().subscribe({
      next: list => this.orders = list.filter(o => o.status !== 'CANCELLED'),
    });

    this.supplierService.getAll().subscribe({
      next: list => {
        const active = list.filter(s => s.isActive === 'A');
        if (this.transaction?.supplierId && !active.some(s => s.id === this.transaction?.supplierId)) {
          const existing = list.find(s => s.id === this.transaction?.supplierId);
          if (existing) active.unshift(existing);
        }
        this.suppliers = active;
      },
    });

    this.purchaseService.getAll().subscribe({
      next: list => this.purchases = list,
    });

    this.employeeService.getAll().subscribe({
      next: list => {
        const active = list.filter(e => e.state === 'ACTIVE');
        if (this.transaction?.employeeId && !active.some(e => e.id === this.transaction?.employeeId)) {
          const existing = list.find(e => e.id === this.transaction?.employeeId);
          if (existing) active.unshift(existing);
        }
        this.employees = active;
      },
    });
  }

  get conversions(): FormArray {
    return this.form.get('conversions') as FormArray;
  }

  get selectedType(): CashTransactionType {
    return this.form.get('type')?.value as CashTransactionType;
  }

  get selectedCategory(): CashCategory {
    return this.form.get('category')?.value as CashCategory;
  }

  get availableCategories(): readonly CashCategory[] {
    return this.selectedType === 'INCOME' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  }

  get selectedClientName(): string {
    if (this.readOnly && this.transaction) return this.transaction.counterpartyName;
    const id = this.form.get('clientId')?.value as number | null;
    if (!id) return '';
    return this.clients.find(c => c.id === id)?.clientName ?? this.transaction?.clientName ?? '';
  }

  get totalUzsInput(): number {
    const cashUzs     = Number(this.form.get('cashUzs')?.value) || 0;
    const transferUzs = Number(this.form.get('transferUzs')?.value) || 0;
    const cardUzs     = Number(this.form.get('cardUzs')?.value) || 0;
    return cashUzs + transferUzs + cardUzs;
  }

  get cashUsdInput(): number {
    return Number(this.form.get('cashUsd')?.value) || 0;
  }

  get totalConvertedUzs(): number {
    return this.conversions.controls.reduce((sum, ctrl) => {
      const amt = Number(ctrl.get('amountUzs')?.value) || 0;
      return sum + (amt > 0 ? amt : 0);
    }, 0);
  }

  get totalConvertedUsd(): number {
    return this.conversions.controls.reduce((sum, _, idx) => sum + this.conversionResultUsd(idx), 0);
  }

  /** Green box — To'lov summasi (UZS) = Jami so'm - Konvertatsiya qilingan so'm */
  get paidUzs(): number {
    if (this.readOnly && this.transaction) return Number(this.transaction.conversionUzs ?? 0);
    return Math.max(0, this.totalUzsInput - this.totalConvertedUzs);
  }

  /** Green box — To'lov summasi (USD) = Naqd USD + Konvertatsiya USD */
  get paidUsd(): number {
    if (this.readOnly && this.transaction) return Number(this.transaction.totalUsd ?? 0);
    return this.cashUsdInput + this.totalConvertedUsd;
  }

  /** Peach box — Qarz summasi (UZS / USD) */
  get debtUzs(): number {
    return Number(this.clientDebt?.debtUzs ?? 0);
  }

  get debtUsd(): number {
    return Number(this.clientDebt?.debtUsd ?? 0);
  }

  /** Red box — Joriy qarzi = Qarz summasi - To'lov summasi */
  get currentDebtUzs(): number {
    return this.debtUzs - this.paidUzs;
  }

  get currentDebtUsd(): number {
    return this.debtUsd - this.paidUsd;
  }

  get missingAmountError(): boolean {
    return this.totalUzsInput <= 0 && this.cashUsdInput <= 0;
  }

  get conversionExceedsUzsError(): boolean {
    return this.totalConvertedUzs > this.totalUzsInput;
  }

  get missingConversionRateError(): boolean {
    const mainRate = Number(this.form.get('exchangeRate')?.value) || 0;
    return this.conversions.controls.some(ctrl => {
      const amt = Number(ctrl.get('amountUzs')?.value) || 0;
      const rowRate = Number(ctrl.get('exchangeRate')?.value) || mainRate;
      return amt > 0 && rowRate <= 0;
    });
  }

  conversionResultUsd(index: number): number {
    const grp = this.conversions.at(index) as FormGroup;
    const amt = Number(grp.get('amountUzs')?.value) || 0;
    const rowRate = Number(grp.get('exchangeRate')?.value) || Number(this.form.get('exchangeRate')?.value) || 0;
    if (amt <= 0 || rowRate <= 0) return 0;
    return amt / rowRate;
  }

  addConversionRow(source: ConversionSourceType = 'UZS'): void {
    const mainRate = Number(this.form.get('exchangeRate')?.value) || null;
    this.conversions.push(this.buildConversionGroup(source, 'USD', null, mainRate));
  }

  removeConversionRow(index: number): void {
    if (this.conversions.length > 1) {
      this.conversions.removeAt(index);
    } else {
      this.conversions.at(0).patchValue({ amountUzs: null });
    }
  }

  onMainRateChange(): void {
    const rate = Number(this.form.get('exchangeRate')?.value) || null;
    this.syncConversionRates(rate);
    this.lastMainRate = rate;
  }

  setType(type: CashTransactionType): void {
    if (this.selectedType === type) return;
    const defaultCategory: CashCategory = type === 'INCOME' ? 'CLIENT_PAYMENT' : 'SUPPLIER_PAYMENT';
    this.form.patchValue({
      type,
      category: defaultCategory,
      clientId: null,
      orderId: null,
      supplierId: null,
      purchaseId: null,
      employeeId: null,
    });
    this.clientDebt = null;
  }

  onCategoryChange(category: CashCategory): void {
    if (category !== 'CLIENT_PAYMENT') {
      this.form.patchValue({ clientId: null, orderId: null });
      this.clientDebt = null;
    }
    if (category !== 'SUPPLIER_PAYMENT') {
      this.form.patchValue({ supplierId: null, purchaseId: null });
    }
    if (category !== 'SALARY') {
      this.form.patchValue({ employeeId: null });
    }
  }

  onClientChange(clientId: number | null): void {
    if (clientId) {
      this.loadClientDebt(clientId);
    } else {
      this.clientDebt = null;
    }
  }

  employeeFullName(emp: Employee): string {
    return `${emp.lastName ?? ''} ${emp.firstName ?? ''}`.trim();
  }

  cancel(): void {
    this.dialogRef.close();
  }

  submit(): void {
    if (this.form.invalid || this.missingAmountError || this.conversionExceedsUzsError || this.missingConversionRateError) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.value as {
      type: CashTransactionType;
      category: CashCategory;
      transactionDate: string;
      clientId: number | null;
      orderId: number | null;
      supplierId: number | null;
      purchaseId: number | null;
      employeeId: number | null;
      cashUzs: number | null;
      cashUsd: number | null;
      transferUzs: number | null;
      transferFrom: string;
      cardUzs: number | null;
      cardType: string | null;
      exchangeRate: number | null;
      description: string;
      conversions: {
        sourceType: string;
        targetCurrency: string;
        amountUzs: number | null;
        exchangeRate: number | null;
      }[];
    };

    const numOrNull = (v: number | null): number | null => (v != null && Number(v) > 0 ? Number(v) : null);
    const mainRate = numOrNull(raw.exchangeRate);

    const conversionsPayload: CashConversionDto[] = (raw.conversions ?? [])
      .filter(c => c.amountUzs != null && Number(c.amountUzs) > 0)
      .map(c => ({
        sourceType:     c.sourceType || 'UZS',
        targetCurrency: c.targetCurrency || 'USD',
        amountUzs:      Number(c.amountUzs),
        exchangeRate:   numOrNull(c.exchangeRate) ?? mainRate ?? 0,
      }));

    const dto: CashTransactionDto = {
      type:            raw.type,
      category:        raw.category,
      transactionDate: raw.transactionDate ? `${raw.transactionDate}T12:00:00` : undefined,
      clientId:        raw.category === 'CLIENT_PAYMENT' ? raw.clientId : null,
      orderId:         raw.category === 'CLIENT_PAYMENT' ? raw.orderId : null,
      supplierId:      raw.category === 'SUPPLIER_PAYMENT' ? raw.supplierId : null,
      purchaseId:      raw.category === 'SUPPLIER_PAYMENT' ? raw.purchaseId : null,
      employeeId:      raw.category === 'SALARY' ? raw.employeeId : null,
      cashUzs:         numOrNull(raw.cashUzs),
      cashUsd:         numOrNull(raw.cashUsd),
      transferUzs:     numOrNull(raw.transferUzs),
      transferFrom:    raw.transferFrom?.trim() || null,
      cardUzs:         numOrNull(raw.cardUzs),
      cardType:        raw.cardType || null,
      exchangeRate:    mainRate,
      conversions:     conversionsPayload,
      description:     raw.description?.trim() || null,
    };

    this.dialogRef.close({ id: this.transaction?.id, dto });
  }

  private buildConversionGroup(
    sourceType: string,
    targetCurrency: string,
    amountUzs: number | null,
    exchangeRate: number | null,
  ): FormGroup {
    return this.fb.group({
      sourceType:     [sourceType || 'UZS'],
      targetCurrency: [targetCurrency || 'USD'],
      amountUzs:      [amountUzs, Validators.min(0)],
      exchangeRate:   [exchangeRate, Validators.min(0)],
    });
  }

  private syncConversionRates(rate: number | null): void {
    this.conversions.controls.forEach(ctrl => {
      const current = Number(ctrl.get('exchangeRate')?.value) || null;
      if (current == null || current === this.lastMainRate) {
        ctrl.patchValue({ exchangeRate: rate });
      }
    });
  }

  private loadClientDebt(clientId: number): void {
    this.debtLoading = true;
    this.cashboxService.getClientDebt(clientId, this.transaction?.id).subscribe({
      next: debt => {
        this.clientDebt = debt;
        this.debtLoading = false;
      },
      error: () => {
        this.clientDebt = null;
        this.debtLoading = false;
      },
    });
  }

  private toDateInput(iso?: string | null): string {
    if (iso) return iso.slice(0, 10);
    const now = new Date();
    const pad = (n: number): string => String(n).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  }
}
