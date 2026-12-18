import { Controller, Get } from '@nestjs/common';
import { config } from './config';
import { Public } from './common/decorators/public.decorator';

/** Informations publiques du site : mentions légales et durées de conservation RGPD. */
@Public()
@Controller('site-info')
export class SiteInfoController {
  @Get()
  get() {
    const { legal, gdpr } = config();
    return {
      legal,
      retention: {
        conversationMonths: gdpr.conversationRetentionMonths,
        galleryDaysAfterExpiry: gdpr.galleryPurgeDaysAfterExpiry,
      },
    };
  }
}
