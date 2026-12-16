import React from "react";

export interface ResponsivePictureProps {
  src: string;
  fallbackSrc?: string;
  srcSet?: string;
  sizes?: string;
  alt: string;
  aspectClassName?: string;
  className?: string;
  imgClassName?: string;
  width?: number;
  height?: number;
  loading?: "eager" | "lazy";
  decoding?: "async" | "sync" | "auto";
  fetchPriority?: "high" | "low" | "auto";
  children?: React.ReactNode;
}

/**
 * Fixed-aspect responsive image frame preventing bottom whitespace gaps
 * and ensuring cover images clip cleanly inside rounded card containers.
 */
export const ResponsivePicture: React.FC<ResponsivePictureProps> = ({
  src,
  fallbackSrc,
  srcSet,
  sizes,
  alt,
  aspectClassName = "aspect-[16/9]",
  className = "",
  imgClassName = "",
  width,
  height,
  loading = "lazy",
  decoding = "async",
  fetchPriority,
  children,
}) => {
  return (
    <div className={`relative w-full overflow-hidden ${aspectClassName} ${className}`}>
      <img
        src={src}
        srcSet={srcSet}
        sizes={sizes}
        alt={alt}
        width={width}
        height={height}
        loading={loading}
        decoding={decoding}
        fetchPriority={fetchPriority}
        onError={(e) => {
          const img = e.currentTarget;
          img.onerror = null;
          if (fallbackSrc && img.src !== fallbackSrc) {
            img.srcset = "";
            img.src = fallbackSrc;
          }
        }}
        className={`absolute inset-0 block h-full w-full object-cover ${imgClassName}`}
      />
      {children}
    </div>
  );
};

export default ResponsivePicture;
