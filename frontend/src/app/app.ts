import { Component, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';

interface Room {
  _id: string;
  name: string;
  capacity: number;
  location: string;
}

interface Reservation {
  _id: string;
  room: string;
  date: string;
  startHour: number;
  endHour: number;
  mine: boolean;   // la reserva és de l'usuari amb sessió iniciada
  user?: string;   // només present a les reserves pròpies
}

interface Session {
  token: string;
  id: string;
  name: string;
}

const API = 'http://localhost:3000/api';
const SESSION_KEY = 'sessio';

@Component({
  selector: 'app-root',
  imports: [FormsModule],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  private http = inject(HttpClient);

  rooms = signal<Room[]>([]);
  selectedRoom = signal<Room | null>(null);
  selectedDay = signal<number | null>(null);
  reservations = signal<Reservation[]>([]);
  message = signal('');

  session = signal<Session | null>(this.readSession());
  registering = signal(false);

  // Camps del formulari d'accés
  name = '';
  email = '';
  password = '';

  weekDays = ['Dl', 'Dt', 'Dc', 'Dj', 'Dv', 'Ds', 'Dg'];
  days = Array.from({ length: 28 }, (_, i) => i + 1);   // 1..28
  hours = Array.from({ length: 14 }, (_, i) => i + 8);  // 8..21

  constructor() {
    this.http.get<Room[]>(`${API}/rooms`).subscribe(data => this.rooms.set(data));
  }

  // ---------- Sessió ----------

  private readSession(): Session | null {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  private authHeaders() {
    return { Authorization: `Bearer ${this.session()?.token}` };
  }

  toggleMode() {
    this.registering.update(v => !v);
    this.message.set('');
  }

  submitAuth() {
    if (this.registering()) {
      this.register();
    } else {
      this.login();
    }
  }

  private register() {
    this.http
      .post(`${API}/auth/register`, { name: this.name, email: this.email, password: this.password })
      .subscribe({
        next: () => {
          this.password = '';
          this.registering.set(false);
          this.message.set('Compte creat. Ara pots iniciar sessió');
        },
        error: (err: HttpErrorResponse) =>
          this.message.set(err.error?.error ?? "No s'ha pogut crear el compte")
      });
  }

  private login() {
    this.http
      .post<Session>(`${API}/auth/login`, { email: this.email, password: this.password })
      .subscribe({
        next: session => {
          this.password = '';
          localStorage.setItem(SESSION_KEY, JSON.stringify(session));
          this.session.set(session);
          this.message.set('');
          this.loadReservations(); // per saber quines reserves són meves
        },
        error: (err: HttpErrorResponse) =>
          this.message.set(err.error?.error ?? "No s'ha pogut iniciar sessió")
      });
  }

  logout() {
    localStorage.removeItem(SESSION_KEY);
    this.session.set(null);
    this.message.set('');
    this.loadReservations();
  }

  isMine(reservation: Reservation): boolean {
    return reservation.mine;
  }

  // ---------- Sales i calendari ----------

  selectRoom(room: Room) {
    this.selectedRoom.set(room);
    this.message.set('');
    this.loadReservations();
  }

  selectDay(day: number) {
    this.selectedDay.set(day);
    this.message.set('');
    this.loadReservations();
  }

  // Data seleccionada en format YYYY-MM-DD
  private currentDate(): string | null {
    const day = this.selectedDay();
    return day ? `2027-02-${String(day).padStart(2, '0')}` : null;
  }

  loadReservations() {
    const room = this.selectedRoom();
    const date = this.currentDate();
    if (!room || !date) {
      this.reservations.set([]);
      return;
    }
    // Si hi ha sessió s'envia el token, perquè el servidor pugui marcar les reserves pròpies
    const headers = this.session() ? this.authHeaders() : {};
    this.http
      .get<Reservation[]>(`${API}/rooms/${room._id}/reservations`, { params: { date }, headers })
      .subscribe(data => this.reservations.set(data));
  }

  // Retorna la reserva que ocupa l'hora indicada, o undefined si està lliure
  reservationAt(hour: number): Reservation | undefined {
    return this.reservations().find(r => r.startHour <= hour && hour < r.endHour);
  }

  // ---------- Reservar i cancel·lar ----------

  private handleError(err: HttpErrorResponse, fallback: string) {
    if (err.status === 401) {
      this.logout(); // token caducat o invàlid
    }
    this.message.set(err.error?.error ?? fallback);
    this.loadReservations();
  }

  reserve(hour: number) {
    const room = this.selectedRoom();
    const date = this.currentDate();
    if (!room || !date || !this.session()) return;
    this.http
      .post<Reservation>(
        `${API}/reservations`,
        { room: room._id, date, startHour: hour, endHour: hour + 1 },
        { headers: this.authHeaders() }
      )
      .subscribe({
        next: () => {
          this.message.set('Reserva creada');
          this.loadReservations();
        },
        error: (err: HttpErrorResponse) => this.handleError(err, "No s'ha pogut reservar")
      });
  }

  cancel(reservation: Reservation) {
    this.http
      .delete(`${API}/reservations/${reservation._id}`, { headers: this.authHeaders() })
      .subscribe({
        next: () => {
          this.message.set('Reserva cancel·lada');
          this.loadReservations();
        },
        error: (err: HttpErrorResponse) => this.handleError(err, "No s'ha pogut cancel·lar")
      });
  }
}