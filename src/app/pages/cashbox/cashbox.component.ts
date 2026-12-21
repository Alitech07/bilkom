import { Component, OnInit, ViewChild } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { GridComponent } from '../../components/grid/grid.component';
import { GridPage } from '../../services/grid.service';
import {
  CASH_CATEGORY_LABELS,
  CASH_TYPE_LABELS,
  CashBalance,
  CashCategory,
  CashTransactionType,
  CashboxService,
} from '../../services/cashbox.service';
import { ToastService } from '../../services/toast.service';
import {
  AddEditCashboxFormComponent,
  CashboxDialogData,
  CashboxFormResult,
} from './add-edit-cashbox-form/add-edit-cashbox-form.component';

@Component({
  selector: 'app-cashbox',
  templateUrl: './cashbox.component.html',
  styleUrls: ['./cashbox.component.scss'],
})
export class CashboxComponent implements OnInit {
  readonly gridId = 21;

  @ViewChild(GridComponent) grid?: GridComponent;
  pageConfig: GridPage | null = null;

  readonly typeLabels: Record<string, string> = CASH_TYPE_LABELS;
  readonly categoryLabels: Record<CashCategory, string> = CASH_CATEGORY_LABELS;
  readonly allCategories: CashCategory[] = Object.keys(CASH_CATEGORY_LABELS) as CashCategory[];

  showFilters = false;
  balances: CashBalance[] = [];
  gridFilter: Record<string, string | number> | null = null;

  filterType: CashTransactionType | null = null;
  filterCategory: CashCategory | null = null;
  filterDateFrom = '';
  filterDateTo = '';

  constructor(
    private cashboxService: CashboxService,
    private dialog: MatDialog,
    private toast: ToastService,
  ) {}

  ngOnInit(): void {
    this.loadBalances();
  }

  get cfgSearch(): boolean { return this.pageConfig?.gridConfig.search ?? false; }
  get cfgFilter(): boolean { return this.pageConfig?.gridConfig.filter ?? false; }
  get cfgExcel(): boolean  { return !!this.pageConfig?.gridColumns?.some(c => c.exportable); }

  get hasActiveFilters(): boolean {
    return !!(
      this.filterType ||
      this.filterCategory ||
      this.filterDateFrom ||
      this.filterDateTo
    );
  }

  loadBalances(): void {
    this.cashboxService.getBalances().subscribe({
      next: balances => this.balances = balances,
      error: () => this.toast.error('Kassa balanslarini yuklashda xato'),
    });
  }

  reload(): void {
    this.grid?.load();
    this.loadBalances();
  }

  applyGridFilters(): void {
    const next: Record<string, string | number> = {};
    if (this.filterType)     next['type'] = this.filterType;
    if (this.filterCategory) next['category'] = this.filterCategory;
    if (this.filterDateFrom) next['tx_date__gte'] = this.filterDateFrom;
    if (this.filterDateTo)   next['tx_date__lte'] = this.filterDateTo;
    this.gridFilter = Object.keys(next).length ? next : null;
  }

  onSearch(text: string): void {
    this.grid?.applyFilter(text);
  }

  onExcel(): void {
    this.grid?.exportToExcel();
  }

  toggleFilters(): void {
    this.showFilters = !this.showFilters;
  }

  clearFilters(): void {
    this.filterType = null;
    this.filterCategory = null;
    this.filterDateFrom = '';
    this.filterDateTo = '';
    this.applyGridFilters();
  }

  openAdd(defaultType: CashTransactionType = 'INCOME'): void {
    const data: CashboxDialogData = { defaultType };
    this.dialog.open<AddEditCashboxFormComponent, CashboxDialogData, CashboxFormResult>(
      AddEditCashboxFormComponent,
      { data, width: '1040px', maxWidth: '96vw', disableClose: true },
    ).afterClosed().subscribe(result => {
      if (!result) return;
      this.cashboxService.add(result.dto).subscribe({
        next: res => {
          this.toast.showResult(res);
          if (res.success) this.reload();
        },
        error: () => this.toast.error('Xato yuz berdi'),
      });
    });
  }

  onEdit(row: Record<string, unknown>): void {
    const id = Number(row['id'] ?? row['cash_transaction_id']);
    if (!id) return;
    this.cashboxService.getById(id).subscribe({
      next: transaction => {
        if (!transaction) {
          this.toast.error('Kassa amali topilmadi');
          return;
        }
        const data: CashboxDialogData = { transaction };
        this.dialog.open<AddEditCashboxFormComponent, CashboxDialogData, CashboxFormResult>(
          AddEditCashboxFormComponent,
          { data, width: '1040px', maxWidth: '96vw', disableClose: true },
        ).afterClosed().subscribe(result => {
          if (!result) return;
          this.cashboxService.edit(id, result.dto).subscribe({
            next: res => {
              this.toast.showResult(res);
              if (res.success) this.reload();
            },
            error: () => this.toast.error('Xato yuz berdi'),
          });
        });
      },
      error: () => this.toast.error('Ma\'lumotni yuklashda xato'),
    });
  }

  onViewDetail(row: Record<string, unknown>): void {
    const id = Number(row['id'] ?? row['cash_transaction_id']);
    if (!id) return;
    this.cashboxService.getById(id).subscribe({
      next: transaction => {
        if (!transaction) return;
        const data: CashboxDialogData = { transaction, readOnly: true };
        this.dialog.open<AddEditCashboxFormComponent, CashboxDialogData, CashboxFormResult>(
          AddEditCashboxFormComponent,
          { data, width: '1040px', maxWidth: '96vw' },
        );
      },
      error: () => this.toast.error('Ma\'lumotni yuklashda xato'),
    });
  }

  onDelete(row: Record<string, unknown>): void {
    const id = Number(row['id'] ?? row['cash_transaction_id']);
    if (!id) return;
    this.cashboxService.delete(id).subscribe({
      next: res => {
        this.toast.showResult(res);
        if (res.success) this.reload();
      },
      error: () => this.toast.error('Xato yuz berdi'),
    });
  }
}
