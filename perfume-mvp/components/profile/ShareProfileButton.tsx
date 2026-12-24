import ShareButton from "@/components/ui/ShareButton";

export default function ShareProfileButton({ name, username }: { name: string; username: string }) {
  return <ShareButton title={`${name}'s perfumes | CloudPerfumeBD`} path={`/perfumes/${username}`} />;
}
