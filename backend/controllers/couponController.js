const Coupon = require("../models/couponModel");
const ErrorHandler = require("../utils/errorHandler");
const catchAsync = require("../middlewares/catchAsyncErrors");

exports.createCoupon = catchAsync(async (req, res, next) => {
  const payload = {
    ...req.body,
    couponName: req.body.couponName?.trim().toUpperCase(),
  };

  const coupon = await Coupon.create(payload);
  res.status(200).json({
    status: "success",
    data: coupon,
  });
});

exports.getCoupon = catchAsync(async (req, res, next) => {
  const coupons = await Coupon.find();
  // if(!coupons) return next(new ErrorHandler(''))
  res.status(200).json({
    status: "success",
    data: coupons,
  });
});

exports.updateCoupon = catchAsync(async (req, res, next) => {
  const coupon = await Coupon.findByIdAndUpdate(req.params.couponId, req.body, {
    new: true,
    runValidators: true,
  });

  if (!coupon)
    return next(new ErrorHandler("No Coupon found with that ID", 404));

  res.status(200).json({
    status: "success",
    data: coupon,
  });
});

exports.deleteCoupon = catchAsync(async (req, res, next) => {
  const coupon = await Coupon.findByIdAndDelete(req.params.couponId);
  if (!coupon)
    return next(new ErrorHandler("No coupon found with given Id", 404));

  res.status(204).json({
    status: "success",
  });
});

exports.couponValidate = catchAsync(async (req, res, next) => {
  const { couponCode, cartItemsTotalAmount } = req.body;

  if (!couponCode || typeof cartItemsTotalAmount !== "number") {
    return next(new ErrorHandler("Coupon code and cart total are required.", 400));
  }

  const normalizedCouponCode = couponCode.trim().toUpperCase();

  const coupon = await Coupon.findOne({
    couponName: { $regex: `^${normalizedCouponCode}$`, $options: "i" },
    expire: { $gt: new Date() },
  });

  if (!coupon) {
    return next(new ErrorHandler("Invalid coupon code.", 404));
  }

  if (cartItemsTotalAmount < coupon.minAmount) {
    return res.status(200).json({
      status: "success",
      data: {
        couponName: coupon.couponName,
        message: `Add ₹ ${coupon.minAmount - cartItemsTotalAmount} more to avail this offer`,
        finalTotal: cartItemsTotalAmount,
        discountAmount: 0,
      },
    });
  }

  const discountAmount = Math.min(
    cartItemsTotalAmount * (coupon.discount / 100),
    coupon.maxDiscount || Number.POSITIVE_INFINITY
  );

  const finalTotal = Math.max(cartItemsTotalAmount - discountAmount, 0);

  res.status(200).json({
    status: "success",
    data: {
      couponName: coupon.couponName,
      subTitle: coupon.subTitle,
      details: coupon.details,
      minAmount: coupon.minAmount,
      discountAmount,
      finalTotal,
      message: "Coupon applied successfully",
    },
  });
});
