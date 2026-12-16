import { Component, ElementRef, inject, OnInit, signal, viewChild } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { ActivatedRoute, Router, RouterLink } from '@angular/router'
import { LucideAngularModule } from 'lucide-angular'
import { firstValueFrom } from 'rxjs'
import { DishStore } from '../../store/dish.store'
import { DishService } from '../../services/dish.service'
import { IngredientStore } from '../../../ingredients/store/ingredient.store'
import type { CreateDishDto, DishCategory } from '../../models/dish.model'

@Component({
  selector: 'app-dish-form',
  standalone: true,
  imports: [FormsModule, RouterLink, LucideAngularModule],
  templateUrl: './dish-form.component.html',
  styleUrl: './dish-form.component.css'
})
export class DishFormComponent implements OnInit {
  private readonly store = inject(DishStore)
  private readonly service = inject(DishService)
  readonly ingredientStore = inject(IngredientStore)
  private readonly route = inject(ActivatedRoute)
  private readonly router = inject(Router)

  isEditing = false
  dishId: string | null = null
  restaurantId: string = ''
  loading = signal(false)
  error = signal<string | null>(null)
  fieldErrors = signal<{ name?: string; price?: string }>({})
  ingredientError = signal<string | null>(null)
  /** Mensaje para lectores de pantalla (región aria-live). */
  announcement = signal('')

  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput')
  private readonly priceInput = viewChild<ElementRef<HTMLInputElement>>('priceInput')
  private readonly newIngredientSelect = viewChild<ElementRef<HTMLSelectElement>>('newIngredientSelect')

  categories: DishCategory[] = ['entrante', 'principal', 'postre', 'bebida']

  form: CreateDishDto = {
    name: '',
    description: null,
    price: 0,
    category: 'principal',
    available: true,
    ingredients: []
  }

  newIngredientId = ''
  newIngredientQty = 1

  get pageTitle(): string {
    return this.isEditing ? 'Editar plato' : 'Nuevo plato'
  }

  get listUrl(): string {
    return `/restaurants/${this.restaurantId}/dishes`
  }

  getCategoryLabel(category: string): string {
    const labels: Record<string, string> = {
      'entrante': 'Entrante',
      'principal': 'Principal',
      'postre': 'Postre',
      'bebida': 'Bebida'
    }
    return labels[category] ?? category
  }

  ngOnInit(): void {
    this.restaurantId = this.route.parent?.snapshot.params['restaurantId'] ?? ''
    const id = this.route.snapshot.paramMap.get('id')

    if (this.restaurantId) {
      this.ingredientStore.loadByRestaurant(this.restaurantId)
    }

    if (id && this.restaurantId) {
      this.isEditing = true
      this.dishId = id
      this.loadDish()
    }
  }

  private async loadDish(): Promise<void> {
    this.loading.set(true)
    try {
      const dish = await firstValueFrom(this.service.getById(this.restaurantId, this.dishId!))
      this.form = {
        name: dish.name,
        description: dish.description,
        price: dish.price,
        category: dish.category,
        available: dish.available,
        ingredients: [...dish.ingredients]
      }
    } catch {
      this.error.set('No se pudo cargar el plato.')
    } finally {
      this.loading.set(false)
    }
  }

  addIngredient(): void {
    this.ingredientError.set(null)
    let message: string | null = null
    if (!this.newIngredientId) {
      message = 'Selecciona un ingrediente para añadirlo.'
    } else if (!(this.newIngredientQty > 0)) {
      message = 'La cantidad debe ser mayor que 0.'
    } else if (this.form.ingredients.some(i => i.ingredientId === this.newIngredientId)) {
      message = 'Ese ingrediente ya está en el plato.'
    }
    if (message) {
      this.ingredientError.set(message)
      this.announce(message)
      return
    }

    const name = this.getIngredientName(this.newIngredientId)
    this.form.ingredients = [
      ...this.form.ingredients,
      { ingredientId: this.newIngredientId, quantity: this.newIngredientQty }
    ]
    this.newIngredientId = ''
    this.newIngredientQty = 1
    this.announce(`Ingrediente añadido: ${name}.`)
  }

  /** Enter en la cantidad añade el ingrediente en vez de enviar el formulario. */
  onQtyEnter(event: Event): void {
    event.preventDefault()
    this.addIngredient()
  }

  removeIngredient(ingredientId: string): void {
    const name = this.getIngredientName(ingredientId)
    this.form.ingredients = this.form.ingredients.filter(i => i.ingredientId !== ingredientId)
    this.announce(`Ingrediente quitado: ${name}.`)
    // El botón pulsado desaparece del DOM: devolvemos el foco a un sitio con sentido.
    this.newIngredientSelect()?.nativeElement.focus()
  }

  private announce(message: string): void {
    // Vaciar antes permite repetir el mismo mensaje y que se vuelva a anunciar.
    this.announcement.set('')
    setTimeout(() => this.announcement.set(message), 50)
  }

  /** El error de un campo desaparece en cuanto el usuario lo corrige. */
  clearFieldError(field: 'name' | 'price'): void {
    if (!this.fieldErrors()[field]) return
    this.fieldErrors.update(({ [field]: _, ...rest }) => rest)
  }

  private validate(): boolean {
    const errors: { name?: string; price?: string } = {}
    if (!this.form.name?.trim()) {
      errors.name = 'Escribe el nombre del plato.'
    }
    const price = this.form.price as number | null
    if (price === null || price === undefined || Number.isNaN(price)) {
      errors.price = 'Escribe el precio del plato.'
    } else if (price < 0) {
      errors.price = 'El precio no puede ser negativo.'
    }
    this.fieldErrors.set(errors)

    if (errors.name) {
      this.nameInput()?.nativeElement.focus()
    } else if (errors.price) {
      this.priceInput()?.nativeElement.focus()
    }
    return !errors.name && !errors.price
  }

  getIngredientName(ingredientId: string): string {
    const ingredient = this.ingredientStore.ingredients().find(i => i.id === ingredientId)
    return ingredient ? `${ingredient.name} (${ingredient.unit})` : ingredientId
  }

  async onSubmit(): Promise<void> {
    if (this.loading()) return
    this.error.set(null)
    if (!this.validate()) return
    this.loading.set(true)
    try {
      if (this.isEditing && this.dishId) {
        await this.store.update(this.restaurantId, this.dishId, this.form)
      } else {
        await this.store.create(this.restaurantId, this.form)
      }
      this.router.navigate(['/restaurants', this.restaurantId, 'dishes'])
    } catch (err: any) {
      this.error.set(err?.error?.message ?? 'Error al guardar el plato.')
    } finally {
      this.loading.set(false)
    }
  }
}
