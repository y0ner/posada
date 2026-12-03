import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EstadoInsignia, UiInsignia } from './insignia.component';

describe('UiInsignia', () => {
  let fixture: ComponentFixture<UiInsignia>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UiInsignia]
    }).compileComponents();

    fixture = TestBed.createComponent(UiInsignia);
  });

  it('traduce estados de reserva y pago con las clases de la maqueta', () => {
    const casos: Array<[EstadoInsignia, string, string]> = [
      ['PENDING', 'Pendiente', 'badge--llega'],
      ['CONFIRMED', 'Confirmada', 'badge--confirmada'],
      ['CHECKED_IN', 'En casa', 'badge--ocupada'],
      ['CHECKED_OUT', 'Salió', 'badge--libre'],
      ['CANCELLED', 'Cancelada', 'badge--fuera'],
      ['UNPAID', 'Sin pago', 'badge--sin-pago'],
      ['PARTIAL', 'Parcial', 'badge--parcial'],
      ['PAID', 'Pagada', 'badge--pagada']
    ];

    for (const [estado, textoEsperado, claseEsperada] of casos) {
      fixture.componentRef.setInput('estado', estado);
      fixture.detectChanges();

      const badge = (fixture.nativeElement as HTMLElement).querySelector('.badge');
      expect(badge).not.toBeNull();
      expect(badge?.classList.contains(claseEsperada)).toBeTrue();
      expect(badge?.textContent?.trim()).toBe(textoEsperado);
    }
  });
});
