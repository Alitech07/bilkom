import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Order, OrderItem, OrderService } from '../../../services/order.service';
import { isSomCurrency } from '../../../services/settings.service';
import { warehouseProductName } from '../../../services/warehouse.service';

@Component({
  selector: 'app-invoice-detail',
  templateUrl: './invoice-detail.component.html',
  styleUrls: ['./invoice-detail.component.scss']
})
export class InvoiceDetailComponent implements OnInit {
  order: Order | null = null;
  loading = true;
  error = '';

  constructor(
    private route: ActivatedRoute,
    private orderService: OrderService,
  ) {}

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!id) {
      this.error = 'Buyurtma raqami noto\'g\'ri';
      this.loading = false;
      return;
    }
    this.orderService.getById(id).subscribe({
      next: (order) => {
        this.order = order;
        this.loading = false;
      },
      error: () => {
        this.error = 'Buyurtma topilmadi';
        this.loading = false;
      },
    });
  }

  productName = warehouseProductName;

  subtotal(quantity: number, price: number): number {
    return quantity * price;
  }

  itemTotalUsd(item: OrderItem): number | null {
    return (item.currency?.name ?? '').trim().toUpperCase() === 'USD'
      ? this.subtotal(item.quantity, item.price)
      : null;
  }

  itemTotalUzs(item: OrderItem): number | null {
    return isSomCurrency(item.currency?.name ?? '')
      ? this.subtotal(item.quantity, item.price)
      : null;
  }

  get totalUsd(): number {
    return (this.order?.items ?? []).reduce((sum, it) => sum + (this.itemTotalUsd(it) ?? 0), 0);
  }

  get totalUzs(): number {
    return (this.order?.items ?? []).reduce((sum, it) => sum + (this.itemTotalUzs(it) ?? 0), 0);
  }

  print(): void {
    window.print();
  }
}
