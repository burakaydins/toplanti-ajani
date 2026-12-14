import { revalidatePath } from "next/cache";
import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui/button";
import { requireUserId } from "@/lib/auth";
import { listTodos, setTodoDone } from "@/lib/tasks/todos";

async function toggle(id: string, done: boolean) {
  "use server";
  await setTodoDone(await requireUserId(), id, done);
  revalidatePath("/todos");
}

export default async function Todos() {
  const todos = await listTodos(await requireUserId());
  // Açık işler üstte; her grup kendi içinde yeniden eskiye.
  todos.sort((a, b) => Number(a.completed) - Number(b.completed));
  return (
    <main className="space-y-6">
      <AppHeader />
      <h1 className="text-2xl font-semibold">Yapılacaklar</h1>
      {todos.length === 0 && (
        <p className="text-muted-foreground">
          Henüz kayıt yok. Toplantıdan çıkan bir görev kaydını onayladığında burada görünür.
        </p>
      )}
      <ul className="space-y-3">
        {todos.map((todo) => (
          <li
            key={todo.id}
            className={`panel stripe flex flex-wrap items-start justify-between gap-3 ${todo.completed ? "tone-ok" : "tone-warn"}`}
          >
            <div className="min-w-0 space-y-1">
              <p className={todo.completed ? "text-muted-foreground line-through" : "font-medium"}>
                {todo.title}
              </p>
              {todo.notes && <p className="text-sm">{todo.notes}</p>}
              <p className="text-muted-foreground text-sm">
                {todo.due && <>Son tarih {new Date(todo.due).toLocaleDateString("tr-TR")}, </>}
                <Link href={`/meetings/${todo.meetingId}`} className="underline">
                  {todo.meetingTitle}
                </Link>
              </p>
            </div>
            <form action={toggle.bind(null, todo.id, !todo.completed)}>
              <Button type="submit" variant={todo.completed ? "outline" : "default"}>
                {todo.completed ? "Geri al" : "Tamamlandı"}
              </Button>
            </form>
          </li>
        ))}
      </ul>
    </main>
  );
}
