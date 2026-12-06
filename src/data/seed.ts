import { DIVISIONS, type AppData, type Deal, type Lead, type Person, type Task, type TaskStatus } from './types.ts';

const peopleNames = [
  'Alya Pratama', 'Bima Saputra', 'Citra Maharani', 'Damar Wijaya', 'Eka Lestari',
  'Fajar Nugraha', 'Gita Permata', 'Hadi Santoso', 'Intan Kirana', 'Jaya Ramadhan',
];

const taskDefinitions: Array<{
  title: string;
  division: (typeof DIVISIONS)[number];
  assignee: number;
  status: TaskStatus;
  dueOffset: number;
  completedOffset?: number;
  blockedReason?: string;
}> = [
  { title: 'Periksa jadwal produksi mingguan', division: 'Operasional', assignee: 0, status: 'Backlog', dueOffset: 4 },
  { title: 'Rapikan alur permintaan internal', division: 'Operasional', assignee: 1, status: 'Dikerjakan', dueOffset: 2 },
  { title: 'Susun panduan serah terima shift', division: 'Operasional', assignee: 0, status: 'Review', dueOffset: -1 },
  { title: 'Tinjau kebutuhan bahan kemasan', division: 'Operasional', assignee: 1, status: 'Siap dikerjakan', dueOffset: 5 },
  { title: 'Perbarui kalender kampanye demo', division: 'Marketing', assignee: 2, status: 'Selesai', dueOffset: -2, completedOffset: -1 },
  { title: 'Buat konsep konten produk', division: 'Marketing', assignee: 3, status: 'Dikerjakan', dueOffset: 1 },
  { title: 'Rangkum performa kanal promosi', division: 'Marketing', assignee: 2, status: 'Backlog', dueOffset: 7 },
  { title: 'Siapkan materi katalog demo', division: 'Marketing', assignee: 3, status: 'Dikerjakan', dueOffset: -1, blockedReason: 'Menunggu foto produk demo' },
  { title: 'Tindak lanjuti prospek simulasi A', division: 'Sales', assignee: 4, status: 'Dikerjakan', dueOffset: 0 },
  { title: 'Perbarui daftar peluang demo', division: 'Sales', assignee: 5, status: 'Siap dikerjakan', dueOffset: 3 },
  { title: 'Siapkan ringkasan penawaran contoh', division: 'Sales', assignee: 4, status: 'Review', dueOffset: -3 },
  { title: 'Catat umpan balik pelanggan fiktif', division: 'Sales', assignee: 5, status: 'Selesai', dueOffset: -5, completedOffset: -2 },
  { title: 'Cek hasil produksi batch contoh', division: 'Produksi', assignee: 6, status: 'Dikerjakan', dueOffset: 1 },
  { title: 'Susun standar pemeriksaan kualitas', division: 'Produksi', assignee: 7, status: 'Backlog', dueOffset: 8 },
  { title: 'Periksa label kemasan simulasi', division: 'Produksi', assignee: 6, status: 'Selesai', dueOffset: -6, completedOffset: -4 },
  { title: 'Rekap kebutuhan bahan demo', division: 'Produksi', assignee: 7, status: 'Review', dueOffset: 0 },
  { title: 'Cocokkan ringkasan transaksi contoh', division: 'Finance', assignee: 8, status: 'Dikerjakan', dueOffset: -2 },
  { title: 'Perbarui proyeksi kas demo', division: 'Finance', assignee: 9, status: 'Backlog', dueOffset: 6 },
  { title: 'Tinjau biaya kampanye simulasi', division: 'Finance', assignee: 8, status: 'Selesai', dueOffset: -4, completedOffset: -1 },
  { title: 'Susun ringkasan omzet contoh', division: 'Finance', assignee: 9, status: 'Siap dikerjakan', dueOffset: 2 },
  { title: 'Tinjau kebutuhan operasional pekan depan', division: 'Operasional', assignee: 1, status: 'Backlog', dueOffset: 9 },
  { title: 'Periksa jadwal publikasi demo', division: 'Marketing', assignee: 2, status: 'Selesai', dueOffset: -2, completedOffset: -3 },
  { title: 'Rangkum peluang penjualan contoh', division: 'Sales', assignee: 5, status: 'Dikerjakan', dueOffset: 4 },
  { title: 'Validasi catatan batch produksi', division: 'Produksi', assignee: 7, status: 'Backlog', dueOffset: -1 },
  { title: 'Arsipkan dokumen keuangan demo', division: 'Finance', assignee: 9, status: 'Selesai', dueOffset: -3, completedOffset: -5 },
];

function shiftedDate(now: Date, offset: number, hour = 9): Date {
  const date = new Date(now);
  date.setDate(date.getDate() + offset);
  date.setHours(hour, 0, 0, 0);
  return date;
}

function localDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function createSeedData(now = new Date()): AppData {
  const people: Person[] = peopleNames.map((name, index) => ({
    id: `person-${String(index + 1).padStart(2, '0')}`,
    name,
    division: DIVISIONS[Math.floor(index / 2)],
  }));

  const tasks: Task[] = taskDefinitions.map((item, index) => {
    const createdAt = shiftedDate(now, -20 + (index % 15)).toISOString();
    const completedAt = item.completedOffset === undefined ? undefined : shiftedDate(now, item.completedOffset).toISOString();
    return {
      id: `task-${String(index + 1).padStart(2, '0')}`,
      title: item.title,
      description: '',
      assigneeId: people[item.assignee].id,
      division: item.division,
      priority: index % 7 === 0 ? 'Tinggi' : 'Normal',
      status: item.status,
      blocked: Boolean(item.blockedReason),
      ...(item.blockedReason ? { blockedReason: item.blockedReason } : {}),
      startDate: localDate(shiftedDate(now, -5 + (index % 4))),
      dueDate: localDate(shiftedDate(now, item.dueOffset)),
      ...(completedAt ? { completedAt } : {}),
      category: item.division,
      createdAt,
      updatedAt: completedAt ?? createdAt,
    };
  });

  const leads: Lead[] = [
    ['lead-01', 'Prospek Kencana Demo', 'Referral', 'qualified', -2],
    ['lead-02', 'Prospek Pelangi Demo', 'Organik', 'new', -1],
    ['lead-03', 'Prospek Mentari Demo', 'Pameran simulasi', 'contacted', -8],
    ['lead-04', 'Prospek Aruna Demo', 'Referral', 'converted', -14],
    ['lead-05', 'Prospek Puspa Demo', 'Organik', 'new', -3],
    ['lead-06', 'Prospek Lazuardi Demo', 'Media sosial', 'qualified', -24],
    ['lead-07', 'Prospek Samudra Demo', 'Referral', 'lost', -11],
    ['lead-08', 'Prospek Cendana Demo', 'Organik', 'contacted', -5],
    ['lead-09', 'Prospek Nirmala Demo', 'Media sosial', 'new', -35],
    ['lead-10', 'Prospek Andara Demo', 'Referral', 'converted', -6],
    ['lead-11', 'Prospek Kirana Demo', 'Organik', 'qualified', -18],
    ['lead-12', 'Prospek Sagara Demo', 'Pameran simulasi', 'new', 0],
  ].map(([id, name, source, status, offset]) => {
    const createdAt = shiftedDate(now, Number(offset)).toISOString();
    return { id: String(id), name: String(name), source: String(source), status: status as Lead['status'], createdAt, updatedAt: createdAt };
  });

  const dealRows: Array<[string, string, number, Deal['status'], number, string?]> = [
    ['deal-01', 'Paket Kencana Demo', 18500000, 'won', -2, 'lead-01'],
    ['deal-02', 'Paket Pelangi Demo', 12750000, 'open', -1, 'lead-02'],
    ['deal-03', 'Paket Mentari Demo', 9200000, 'won', -8, 'lead-03'],
    ['deal-04', 'Paket Aruna Demo', 15600000, 'lost', -14, 'lead-04'],
    ['deal-05', 'Paket Puspa Demo', 21100000, 'open', -3, 'lead-05'],
    ['deal-06', 'Paket Lazuardi Demo', 8300000, 'won', -24, 'lead-06'],
    ['deal-07', 'Paket Sagara Demo', 13400000, 'open', 0, 'lead-12'],
    ['deal-08', 'Paket Andara Demo', 17800000, 'won', -6, 'lead-10'],
  ];
  const deals: Deal[] = dealRows.map(([id, title, amount, status, offset, leadId]) => {
    const created = shiftedDate(now, Number(offset));
    const closed = status === 'open' ? undefined : shiftedDate(now, Number(offset) + 1);
    return {
      id,
      title,
      customer: title.replace('Paket ', '').replace(' Demo', ''),
      amount,
      status,
      ...(leadId ? { leadId } : {}),
      createdAt: created.toISOString(),
      updatedAt: (closed ?? created).toISOString(),
      ...(closed ? { closedAt: closed.toISOString() } : {}),
    };
  });

  return { tasks, people, leads, deals, updatedAt: now.toISOString() };
}
