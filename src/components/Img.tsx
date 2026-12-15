import Image, { type ImageProps } from "next/image";
import { withSize } from "@/lib/media";

type Props = Omit<ImageProps, "src" | "width" | "height" | "alt"> & {
  src: string;
  alt?: string;
  /** Para imágenes que no están en media.json (fotos del bucket de Supabase). */
  width?: number;
  height?: number;
};

/**
 * next/image para medios locales de /public: toma ancho/alto de src/content/media.json
 * (generado con `pnpm media:manifest`), así el contenido en JSON solo guarda la ruta.
 * Solo en componentes de servidor (media.json es grande); los de cliente reciben las fotos con `withSize`.
 */
export function Img({ src, alt = "", fill, width, height, ...rest }: Props) {
  if (fill) return <Image src={src} alt={alt} fill {...rest} />;
  const image = withSize({ src, width, height });
  return <Image src={src} alt={alt} width={image.width} height={image.height} {...rest} />;
}
