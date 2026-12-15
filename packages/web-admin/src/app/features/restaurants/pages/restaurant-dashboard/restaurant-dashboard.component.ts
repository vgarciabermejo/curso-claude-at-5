import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { ActivatedRoute, RouterLink } from '@angular/router'
import { LucideAngularModule } from 'lucide-angular'
import { RestaurantStore } from '../../store/restaurant.store'

@Component({
  selector: 'app-restaurant-dashboard',
  standalone: true,
  imports: [RouterLink, LucideAngularModule],
  templateUrl: './restaurant-dashboard.component.html',
  styleUrl: './restaurant-dashboard.component.css'
})
export class RestaurantDashboardComponent implements OnInit {
  private readonly route = inject(ActivatedRoute)
  private readonly restaurantStore = inject(RestaurantStore)
  private readonly destroyRef = inject(DestroyRef)

  readonly restaurantId = signal('')
  readonly restaurantName = computed(
    () => this.restaurantStore.getById(this.restaurantId())?.name ?? 'Restaurante'
  )

  ngOnInit(): void {
    // Angular reutiliza el componente al cambiar solo de restaurante,
    // así que hay que reaccionar al cambio del parámetro y no leerlo una vez.
    this.route.parent?.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(params => {
        const restaurantId = params.get('restaurantId') ?? ''
        this.restaurantId.set(restaurantId)
        if (restaurantId && !this.restaurantStore.getById(restaurantId)) {
          this.restaurantStore.loadOne(restaurantId)
        }
      })
  }
}
