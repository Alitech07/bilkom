import { Component, ViewChild } from '@angular/core';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { ToastService } from '../../services/toast.service';
import { GridComponent } from '../../components/grid/grid.component';
import { GridPage } from '../../services/grid.service';
import { Order, OrderService } from '../../services/order.service';
import { OrderFormComponent, OrderFormResult } from './order-form/order-form.component';

@Component({
  selector: 'app-orders',
  templateUrl: './orders.component.html',
  styleUrls: ['./orders.component.scss']
})
export class OrdersComponent {
  // 9 = Mijozlar hisobi, 20 = Mahsulotlar hisobi (core.grids da sozlanadi)
  readonly tabGridIds = [9, 20];

  activeTab = 0;

  // matTabContent renders only the active tab, so each tab's grid needs its own ref
  @ViewChild('clientsGrid')  clientsGrid?: GridComponent;
  @ViewChild('productsGrid') productsGrid?: GridComponent;

  pageConfigs: (GridPage | null)[] = [null, null];

  cfgSearch(i: number): boolean { return this.pageConfigs[i]?.gridConfig.search ?? false; }
  cfgExcel(i: number):  boolean { return !!this.pageConfigs[i]?.gridColumns?.some(c => c.exportable); }

  private get grid(): GridComponent | undefined { return this.clientsGrid; }

  constructor(
    private dialog: MatDialog,
    private toast: ToastService,
    private orderService: OrderService,
    private router: Router,
  ) {}

  onViewInvoice(row: Record<string, any>): void {
    const id = row['order_id'] ?? row['id'];
    if (id) this.router.navigate(['/invoice', id]);
  }

  private saveResult(result: OrderFormResult | undefined): void {
    if (!result) return;
    const req = result.id
      ? this.orderService.edit(result.id, result.dto)
      : this.orderService.add(result.dto);
    req.subscribe({
      next: (res) => {
        this.toast.showResult(res);
        if (res.success) this.grid?.load();
      },
      error: (err) => {
        const message = err?.error?.message ?? 'Xato yuz berdi';
        this.toast.error(message);
      },
    });
  }

  openAdd(): void {
    this.dialog.open(OrderFormComponent, {
      data: null, width: '880px', maxWidth: '96vw', disableClose: true,
    }).afterClosed().subscribe((result: OrderFormResult | undefined) => this.saveResult(result));
  }

  onEdit(row: Record<string, any>): void {
    const id = row['order_id'] ?? row['id'];
    if (!id) return;
    this.orderService.getById(id).subscribe({
      next: (order: Order) => {
        this.dialog.open(OrderFormComponent, {
          data: { order }, width: '880px', maxWidth: '96vw', disableClose: true,
        }).afterClosed().subscribe((result: OrderFormResult | undefined) => this.saveResult(result));
      },
      error: () => this.toast.error('Buyurtma ma\'lumotlarini yuklashda xato'),
    });
  }

  onDelete(row: Record<string, any>): void {
    const id = row['order_id'] ?? row['id'];
    if (!id) return;
    this.orderService.delete(id).subscribe({
      next: (res) => {
        this.toast.showResult(res);
        if (res.success) this.grid?.load();
      },
      error: () => this.toast.error('Xato yuz berdi'),
    });
  }
}


