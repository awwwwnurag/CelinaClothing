import React from 'react';
import { Link } from 'react-router-dom';
import { Star, ShoppingBag } from 'lucide-react';

export const ProductCard = ({ product }) => {
  const { _id, name, price, discount, images, stock, rating, collectionName } = product;

  // Calculate discounted price
  const hasDiscount = discount > 0;
  const finalPrice = hasDiscount ? price * (1 - (discount / 100)) : price;

  return (
    <div className="genz-card group p-3 flex flex-col justify-between">
      {/* Product Image and Badges */}
      <div className="relative overflow-hidden aspect-[3/4] w-full rounded-lg bg-neutral-50 border border-neutral-200/60">
        {/* Badges list */}
        <div className="absolute top-2.5 left-2.5 z-10 flex flex-col gap-1.5 items-start">
          {hasDiscount && (
            <span className="text-[10px] uppercase font-semibold tracking-[0.12em] bg-[#0B1A30]/90 backdrop-blur-sm text-white px-2.5 py-1 rounded-sm shadow-sm inline-block">
              {discount}% Off
            </span>
          )}
          {stock === 0 && (
            <span className="text-[10px] uppercase font-semibold tracking-[0.12em] bg-white/90 backdrop-blur-sm text-neutral-600 border border-neutral-200 px-2.5 py-1 rounded-sm shadow-sm inline-block">
              Sold Out
            </span>
          )}
          {product.featured && (
            <span className="text-[10px] uppercase font-semibold tracking-[0.12em] bg-[#B08D57] text-[#0B1A30] px-2.5 py-1 rounded-sm shadow-sm inline-block">
              Featured
            </span>
          )}
        </div>

        {/* Dynamic Double Hover Image Zoom */}
        <Link to={`/product/${_id}`} className="block w-full h-full">
          <img
            src={typeof images[0] === 'string' ? images[0] : (images[0]?.url || '/placeholder.jpg')}
            alt={name}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
          />
          {images[1] && (
            <img
              src={typeof images[1] === 'string' ? images[1] : (images[1]?.url || '')}
              alt={`${name} alternative`}
              loading="lazy"
              className="absolute top-0 left-0 w-full h-full object-cover opacity-0 transition-all duration-700 ease-out group-hover:opacity-100 group-hover:scale-105"
            />
          )}
        </Link>

        {/* Floating Quick Action Overlay */}
        {stock > 0 && (
          <div className="absolute bottom-3 right-3 z-10 translate-y-12 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300 ease-out">
            <Link
              to={`/product/${_id}`}
              className="flex items-center justify-center bg-white/95 backdrop-blur-sm text-[#0B1A30] border border-[#0B1A30]/10 p-2.5 rounded-full shadow-md hover:bg-[#0B1A30] hover:text-white transition-colors duration-200"
              aria-label={`Quick view ${name}`}
            >
              <ShoppingBag size={15} />
            </Link>
          </div>
        )}
      </div>

      {/* Info details */}
      <div className="mt-3.5 text-center space-y-1.5 flex flex-col justify-between flex-grow">
        <div>
          <span className="text-[9px] uppercase font-semibold tracking-[0.18em] text-[#B08D57]">
            {collectionName || 'Collection'}
          </span>
          <h4 className="font-Poppins font-semibold text-xs text-[#0B1A30] mt-1 line-clamp-1 tracking-wide">
            <Link to={`/product/${_id}`} className="hover:text-[#B08D57] transition-colors">
              {name}
            </Link>
          </h4>

          {/* Rating */}
          <div className="flex justify-center items-center gap-1 text-xs text-[#B08D57] mt-1">
            <Star size={11} fill="currentColor" />
            <span className="font-medium text-neutral-600">{rating.toFixed(1)}</span>
          </div>
        </div>

        <div>
          {/* Price breakdown */}
          <div className="flex justify-center items-baseline gap-2 text-sm font-semibold mt-1">
            <span className="text-[#0B1A30]">
              ₹{finalPrice.toLocaleString('en-IN')}
            </span>
            {hasDiscount && (
              <span className="text-xs text-neutral-400 line-through font-normal">
                ₹{price.toLocaleString('en-IN')}
              </span>
            )}
          </div>

          <Link to={`/product/${_id}`} className="block w-full mt-3">
            <button
              disabled={stock === 0}
              className={`w-full text-[10px] font-semibold py-2.5 px-4 rounded-sm uppercase tracking-[0.16em] transition-colors duration-200 ${
                stock === 0
                  ? 'bg-neutral-100 text-neutral-400 cursor-not-allowed border border-neutral-200'
                  : 'bg-[#0B1A30] text-white hover:bg-[#B08D57] hover:text-[#0B1A30]'
              }`}
            >
              {stock === 0 ? 'Sold Out' : 'Quick View'}
            </button>
          </Link>
        </div>
      </div>
    </div>
  );
};
export default ProductCard;
