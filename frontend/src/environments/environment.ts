// Production settings. Point apiUrl at the deployed ASP.NET Core API.
export const environment = {
  production: true,
  apiUrl: 'https://api.ironforge.gym/api',
  /** Origin that serves uploaded images (wwwroot/uploads), usually the API host. */
  assetsUrl: 'https://api.ironforge.gym',
  currency: 'USD',
};
