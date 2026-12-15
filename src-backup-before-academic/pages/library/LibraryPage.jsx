import { useEffect, useState } from "react";
import { api } from "../../api/client";

function Card({ title, children }) {
  return (
    <div className="bg-surface rounded-2xl shadow-card p-5 mb-6">
      <h2 className="text-sm font-semibold text-ink mb-3">{title}</h2>
      {children}
    </div>
  );
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

export default function LibraryPage() {
  const [books, setBooks] = useState([]);
  const [students, setStudents] = useState([]);
  const [borrowRecords, setBorrowRecords] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [bookForm, setBookForm] = useState({ title: "", author: "", isbn: "", total_copies: "1" });
  const [borrowForm, setBorrowForm] = useState({
    book_id: "",
    student_id: "",
    borrowed_date: todayStr(),
    due_date: "",
  });
  const [returnDates, setReturnDates] = useState({});

  async function loadAll() {
    setError("");
    try {
      const [b, s, br] = await Promise.all([
        api.get("/library/books"),
        api.get("/students"),
        api.get("/library/borrow-records?status=borrowed"),
      ]);
      setBooks(b);
      setStudents(s);
      setBorrowRecords(br);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function bookTitleFor(id) {
    return books.find((b) => b.id === id)?.title || `Book #${id}`;
  }
  function studentNameFor(id) {
    return students.find((s) => s.id === id)?.full_name || `Student #${id}`;
  }

  async function submitBook(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      await api.post("/library/books", {
        title: bookForm.title,
        author: bookForm.author || undefined,
        isbn: bookForm.isbn || undefined,
        total_copies: Number(bookForm.total_copies),
      });
      setBookForm({ title: "", author: "", isbn: "", total_copies: "1" });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function submitBorrow(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      await api.post("/library/borrow", {
        book_id: Number(borrowForm.book_id),
        student_id: Number(borrowForm.student_id),
        borrowed_date: borrowForm.borrowed_date,
        due_date: borrowForm.due_date || undefined,
      });
      setMessage("Book borrowed.");
      setBorrowForm({ book_id: "", student_id: "", borrowed_date: todayStr(), due_date: "" });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function returnBook(borrowId) {
    setError("");
    setMessage("");
    const returnedDate = returnDates[borrowId] || todayStr();
    try {
      await api.post(`/library/return/${borrowId}`, { returned_date: returnedDate });
      setMessage("Book returned.");
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="p-4 sm:p-8 max-w-3xl">
      <h1 className="text-xl font-semibold text-ink mb-4">Library</h1>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 text-red-700 text-sm px-3 py-2">{error}</div>
      )}
      {message && (
        <div className="mb-4 rounded-lg bg-green-50 text-green-700 text-sm px-3 py-2">{message}</div>
      )}

      <Card title="Books">
        <form onSubmit={submitBook} className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4">
          <input
            placeholder="Title"
            value={bookForm.title}
            onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            required
          />
          <input
            placeholder="Author"
            value={bookForm.author}
            onChange={(e) => setBookForm({ ...bookForm, author: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
          />
          <input
            placeholder="ISBN (optional)"
            value={bookForm.isbn}
            onChange={(e) => setBookForm({ ...bookForm, isbn: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
          />
          <input
            type="number"
            placeholder="Total copies"
            value={bookForm.total_copies}
            onChange={(e) => setBookForm({ ...bookForm, total_copies: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            required
          />
          <button className="col-span-2 bg-school hover:bg-school-dark text-white rounded-lg px-4 py-2 text-sm font-medium">
            Add Book
          </button>
        </form>
        <div className="space-y-1 text-sm">
          {books.map((b) => (
            <div key={b.id} className="flex justify-between px-2 py-1">
              <span>{b.title} {b.author ? `— ${b.author}` : ""}</span>
              <span className="text-muted">{b.copies_available}/{b.total_copies} available</span>
            </div>
          ))}
          {books.length === 0 && <p className="text-muted text-sm">No books yet.</p>}
        </div>
      </Card>

      <Card title="Borrow a Book">
        <form onSubmit={submitBorrow} className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <select
            value={borrowForm.book_id}
            onChange={(e) => setBorrowForm({ ...borrowForm, book_id: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            required
          >
            <option value="">Book</option>
            {books.map((b) => (
              <option key={b.id} value={b.id} disabled={b.copies_available === 0}>
                {b.title} ({b.copies_available} available)
              </option>
            ))}
          </select>
          <select
            value={borrowForm.student_id}
            onChange={(e) => setBorrowForm({ ...borrowForm, student_id: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            required
          >
            <option value="">Student</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>{s.full_name}</option>
            ))}
          </select>
          <input
            type="date"
            value={borrowForm.borrowed_date}
            onChange={(e) => setBorrowForm({ ...borrowForm, borrowed_date: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            required
          />
          <input
            type="date"
            placeholder="Due date"
            value={borrowForm.due_date}
            onChange={(e) => setBorrowForm({ ...borrowForm, due_date: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
          />
          <button className="col-span-2 bg-school hover:bg-school-dark text-white rounded-lg px-4 py-2 text-sm font-medium">
            Borrow
          </button>
        </form>
      </Card>

      <Card title="Currently Borrowed">
        <div className="space-y-2 text-sm">
          {borrowRecords.map((r) => (
            <div key={r.id} className="flex flex-wrap gap-y-2 items-center justify-between px-2 py-1">
              <div>
                <p className="text-ink">{bookTitleFor(r.book_id)} — {studentNameFor(r.student_id)}</p>
                <p className="text-muted text-xs">
                  Borrowed {r.borrowed_date} {r.due_date ? `· Due ${r.due_date}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={returnDates[r.id] || todayStr()}
                  onChange={(e) => setReturnDates({ ...returnDates, [r.id]: e.target.value })}
                  className="rounded-lg border border-gray-200 px-2 py-1 text-xs"
                />
                <button
                  onClick={() => returnBook(r.id)}
                  className="text-school hover:text-school-dark text-xs font-medium"
                >
                  Return
                </button>
              </div>
            </div>
          ))}
          {borrowRecords.length === 0 && (
            <p className="text-muted text-sm">No books currently borrowed.</p>
          )}
        </div>
      </Card>
    </div>
  );
}
