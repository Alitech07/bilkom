import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AuthGuard } from './guards/auth.guard';
import { MainLayoutComponent } from './layouts/main-layout/main-layout.component';
import { LoginComponent } from './pages/login/login.component';
import { DashboardComponent } from './pages/dashboard/dashboard.component';
import { ProductsComponent } from './pages/products/products.component';
import { WarehouseComponent } from './pages/warehouse/warehouse.component';
import { OrdersComponent } from './pages/orders/orders.component';
import { CustomersComponent } from './pages/customers/customers.component';
import { InvoiceComponent } from './pages/invoice/invoice.component';
import { EmployeesComponent } from './pages/employees/employees.component';
import { RolesComponent } from './pages/roles/roles.component';
import { ModulesComponent } from './pages/modules/modules.component';
import { SuppliersComponent } from './pages/suppliers/suppliers.component';
import { PurchasesComponent } from './pages/purchases/purchases.component';
import { PermissionsComponent } from './pages/permissions/permissions.component';
import { InvoiceDetailComponent } from './pages/invoice/invoice-detail/invoice-detail.component';
import { CategoriesComponent } from './pages/categories/categories.component';
import { SettingsComponent } from './pages/settings/settings.component';
import { ProfileComponent } from './pages/profile/profile.component';
import { CashboxComponent } from './pages/cashbox/cashbox.component';

const routes: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: 'login', component: LoginComponent },
  // Chop etish uchun navbar/sidebar'siz sahifa
  { path: 'invoice/:id', component: InvoiceDetailComponent, canActivate: [AuthGuard] },
  {
    path: '',
    component: MainLayoutComponent,
    canActivate: [AuthGuard],
    children: [
      { path: 'dashboard',      component: DashboardComponent },
      { path: 'products',        component: ProductsComponent },
      { path: 'warehouse',       component: WarehouseComponent },
      { path: 'orders',          component: OrdersComponent },
      { path: 'customers',       component: CustomersComponent },
      { path: 'invoice',         component: InvoiceComponent },
      { path: 'suppliers',       component: SuppliersComponent },
      { path: 'purchases',       component: PurchasesComponent },
      { path: 'cashbox',         component: CashboxComponent },
      { path: 'employees',   component: EmployeesComponent },
      { path: 'roles',       component: RolesComponent },
      { path: 'modules',     component: ModulesComponent },
      { path: 'permissions', component: PermissionsComponent },
      { path: 'categories', component: CategoriesComponent },
      { path: 'settings',   component: SettingsComponent },
      { path: 'profile',    component: ProfileComponent },
    ]
  },
  { path: '**', redirectTo: 'login' }
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule {}
