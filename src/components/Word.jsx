/** Mot géant : sa taille est calculée pour remplir la largeur, et le verre peut le déformer. */
export default function Word({ as: Tag = 'h2', className = '', children, ...rest }) {
  return (
    <Tag className={`word ${className}`} data-word="" {...rest}>
      {children}
    </Tag>
  );
}
