import { redirect } from "next/navigation";

// The board list lives at "/".
export default function BoardIndex() {
  redirect("/");
}
