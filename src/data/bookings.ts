import { all, one, run, type Db, type Param } from '../db/connection';
import type { BookedSlot } from '../domain/schedule';
import { newId } from '../lib/crypto';

export type BookingOutcome = 'completed' | 'no_show';

export interface Booking {
  id: string;
  customerId: string;
  serviceId: string;
  conversationId: string | null;
  date: string;
  start: string;
  people: number;
  origin: 'alba' | 'counter';
  status: 'confirmed' | 'cancelled';
  refund: 'none' | 'due' | 'done';
  /** Desfecho registrado pela equipe depois do horário; nulo enquanto não houver. */
  outcome: BookingOutcome | null;
  createdAt: number;
}

const COLUMNS = `id, customer_id AS customerId, service_id AS serviceId, conversation_id AS conversationId, date, start,
  people, origin, status, refund, outcome, created_at AS createdAt`;

export const getBooking = (db: Db, businessId: string, id: string): Booking | undefined =>
  one<Booking>(
    db,
    `SELECT ${COLUMNS} FROM bookings WHERE business_id = ? AND id = ?`,
    businessId,
    id,
  );

export interface BookingQuery {
  from?: string;
  to?: string;
  customerId?: string;
}

export function listBookings(db: Db, businessId: string, query: BookingQuery = {}): Booking[] {
  const where = ['business_id = ?'];
  const params: Param[] = [businessId];
  if (query.from) {
    where.push('date >= ?');
    params.push(query.from);
  }
  if (query.to) {
    where.push('date <= ?');
    params.push(query.to);
  }
  if (query.customerId) {
    where.push('customer_id = ?');
    params.push(query.customerId);
  }
  return all<Booking>(
    db,
    `SELECT ${COLUMNS} FROM bookings WHERE ${where.join(' AND ')} ORDER BY date, start`,
    ...params,
  );
}

/** Reservas ativas de uma pessoa da equipe num dia, com a duração do serviço de cada uma. */
export const activeSlotsFor = (
  db: Db,
  businessId: string,
  staffId: string,
  date: string,
): BookedSlot[] =>
  all<BookedSlot>(
    db,
    `SELECT b.id, b.start, s.minutes FROM bookings b JOIN services s ON s.id = b.service_id
     WHERE b.business_id = ? AND s.staff_id = ? AND b.date = ? AND b.status = 'confirmed'`,
    businessId,
    staffId,
    date,
  );

export type NewBooking = Omit<Booking, 'id' | 'status' | 'refund' | 'outcome'>;

export function insertBooking(db: Db, businessId: string, input: NewBooking): string {
  const id = newId();
  run(
    db,
    `INSERT INTO bookings (id, business_id, customer_id, service_id, conversation_id, date, start, people, origin, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    businessId,
    input.customerId,
    input.serviceId,
    input.conversationId,
    input.date,
    input.start,
    input.people,
    input.origin,
    input.createdAt,
  );
  return id;
}

export const moveBooking = (db: Db, id: string, date: string, start: string): void =>
  run(db, 'UPDATE bookings SET date = ?, start = ? WHERE id = ?', date, start, id);

export const cancelBooking = (db: Db, id: string, refundDue: boolean): void =>
  run(
    db,
    "UPDATE bookings SET status = 'cancelled', refund = ? WHERE id = ?",
    refundDue ? 'due' : 'none',
    id,
  );

export const setOutcome = (db: Db, id: string, outcome: BookingOutcome): void =>
  run(db, 'UPDATE bookings SET outcome = ? WHERE id = ?', outcome, id);

export const markRefunded = (db: Db, id: string): void =>
  run(db, "UPDATE bookings SET refund = 'done' WHERE id = ?", id);
