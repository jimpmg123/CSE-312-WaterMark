type ResultCardProps = {
  title: string;
  children: React.ReactNode;
};

export default function ResultCard({ title, children }: ResultCardProps) {
  return (
    <section className="result-card">
      <h3>{title}</h3>
      {children}
    </section>
  );
}
