import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UiLlavero, tipoLlaveroDesdeNombre } from './llavero.component';

describe('UiLlavero', () => {
  let fixture: ComponentFixture<UiLlavero>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UiLlavero]
    }).compileComponents();

    fixture = TestBed.createComponent(UiLlavero);
  });

  it('aplica clases de esmalte y estado libre en tamaño normal', () => {
    fixture.componentRef.setInput('numero', '101');
    fixture.componentRef.setInput('tipo', 'sencilla');
    fixture.componentRef.setInput('estado', 'libre');
    fixture.componentRef.setInput('etiqueta', 'Disponible');
    fixture.componentRef.setInput('subtitulo', 'Libre');
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('.llavero-oval.llavero-oval--sencilla')).not.toBeNull();
    expect(host.querySelector('.llavero-num')?.textContent?.trim()).toBe('101');
    expect(host.querySelector('.llavero-meta--libre')?.textContent?.trim()).toBe('Libre');
  });

  it('muestra etiqueta latón cuando el estado es llega', () => {
    fixture.componentRef.setInput('numero', '208');
    fixture.componentRef.setInput('tipo', 'suite');
    fixture.componentRef.setInput('estado', 'llega');
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('.llavero-oval.llavero-oval--suite')).not.toBeNull();
    expect(host.querySelector('.llavero-etiqueta-laton')?.textContent?.trim()).toBe('Llega hoy');
  });

  it('renderiza contorno punteado con alerta en salidas con saldo', () => {
    fixture.componentRef.setInput('numero', '304');
    fixture.componentRef.setInput('tipo', 'doble');
    fixture.componentRef.setInput('estado', 'sale');
    fixture.componentRef.setInput('alerta', true);
    fixture.componentRef.setInput('subtitulo', 'Saldo $ 186.000');
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(
      host.querySelector('.llavero-contorno.llavero-contorno--sale.llavero-contorno--alerta')
    ).not.toBeNull();
    expect(host.querySelector('.punto.punto--doble')).not.toBeNull();
    expect(host.querySelector('.llavero-meta--sale')).not.toBeNull();
  });

  it('renderiza llavero fuera de servicio y versión compacta', () => {
    fixture.componentRef.setInput('numero', '306');
    fixture.componentRef.setInput('tipo', 'familiar');
    fixture.componentRef.setInput('estado', 'fuera');
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('.llavero-fuera')).not.toBeNull();

    fixture.componentRef.setInput('tamano', 'compacto');
    fixture.detectChanges();
    expect(host.querySelector('.llavero-mini.llavero-mini--fuera')).not.toBeNull();

    fixture.componentRef.setInput('estado', 'ocupada');
    fixture.detectChanges();
    expect(host.querySelector('.llavero-mini.llavero-mini--familiar')).not.toBeNull();
  });

  it('convierte nombres de tipos de habitación a esmaltes', () => {
    expect(tipoLlaveroDesdeNombre('Suite')).toBe('suite');
    expect(tipoLlaveroDesdeNombre('Familiar')).toBe('familiar');
    expect(tipoLlaveroDesdeNombre('Doble Superior')).toBe('doble');
    expect(tipoLlaveroDesdeNombre('Sencilla')).toBe('sencilla');
  });
});
