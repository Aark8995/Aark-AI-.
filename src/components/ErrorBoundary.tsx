import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected interface error.' };
  }

  componentDidCatch(error: Error) {
    console.error('AARK AI ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      const isFa =
        typeof document !== 'undefined' &&
        (document.documentElement.lang === 'fa' ||
          window.localStorage.getItem('aark_lang') === 'fa');
      const isTranslateMutation =
        /removeChild|insertBefore/i.test(this.state.message);

      return (
        <div
          dir={isFa ? 'rtl' : 'ltr'}
          className="notranslate flex min-h-screen items-center justify-center bg-[#edf3f5] dark:bg-[#0c181b] p-6 text-[#14272b] dark:text-[#e6eef0]"
          translate="no"
        >
          <div className="max-w-md rounded-xl border border-[#d5e0e3] dark:border-[#243d44] bg-white dark:bg-[#14272b] p-6 space-y-3">
            <h1 className="text-lg font-bold">
              {isFa ? 'مشکلی پیش آمده است' : 'Something went wrong'}
            </h1>
            <p className="text-sm text-[#4e6970] dark:text-[#9eb7bd] break-words">
              {isTranslateMutation
                ? isFa
                  ? 'ترجمه خودکار مرورگر (Google Translate) ساختار صفحه را تغییر داده است. لطفاً ترجمه خودکار را برای این سایت خاموش کنید و صفحه را دوباره بارگذاری نمایید.'
                  : 'Your browser auto-translator modified the page DOM. Please disable auto-translate for this site and reload.'
                : this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg bg-[#f5c120] px-4 py-2 text-sm font-semibold text-[#14272b] cursor-pointer"
            >
              {isFa ? 'بارگذاری مجدد AARK AI' : 'Reload AARK AI'}
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
