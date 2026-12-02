'use client';
import styles from './schedule.module.css';
import { AppUser } from '@/hooks/useAppState';
import ETClocks from '@/components/ETClocks';

interface Slot { userId: string; start: string; end: string }
interface Schedule { tz: string; days: Slot[][] }
interface SimpleUser { id: string; name: string; color: string; label: string }

interface Props {
  schedule: Schedule;
  users: SimpleUser[];
  me: AppUser;
}

const DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

export default function ScheduleClient({ schedule, users, me }: Props) {
  const userMap = Object.fromEntries(users.map(u => [u.id, u]));

  return (
    <div>
      <ETClocks />
      <h1 className={styles.pageTitle}>График смен</h1>
      <p className={styles.tz}>Часовой пояс: {schedule.tz}</p>
      <div className={styles.table}>
        <div className={styles.headerRow}>
          {DAYS.map(d => <div key={d} className={styles.dayHeader}>{d}</div>)}
        </div>
        <div className={styles.bodyRow}>
          {(schedule.days || []).map((daySlots, di) => (
            <div key={di} className={styles.dayCol}>
              {daySlots.map((slot, si) => {
                const u = userMap[slot.userId];
                if (!u) return null;
                return (
                  <div key={si} className={styles.slot} style={{ borderLeftColor: u.color }}>
                    <span className={styles.slotName} style={{ color: u.color }}>{u.name.split(' / ')[0]}</span>
                    <span className={styles.slotTime}>{slot.start}–{slot.end}</span>
                    <span className={styles.slotLabel}>{u.label}</span>
                  </div>
                );
              })}
              {daySlots.length === 0 && <span className={styles.empty}>—</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
